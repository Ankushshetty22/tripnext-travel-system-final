// Authentication Routes: Register, Login, Validate Credentials
const { db, hashPassword, verifyPassword } = require('../db/database');
const { generateToken, authenticate, logSystemAction } = require('../middleware/auth');
const { isValidEmail, sanitizeString } = require('../middleware/validator');

function handleAuthRoutes(req, res, pathname, method, body) {
  // 1. POST /api/auth/register
  if (pathname === '/api/auth/register' && method === 'POST') {
    const { name, email, password, phone, travelStyle, preferredCurrency } = body;

    if (!name || !name.trim()) {
      return res.json({ error: 'Full name is required.' }, 400);
    }
    if (!isValidEmail(email)) {
      return res.json({ error: 'A valid email address is required.' }, 400);
    }
    if (!password || password.length < 6) {
      return res.json({ error: 'Password must be at least 6 characters long.' }, 400);
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.json({ error: 'An account with this email already exists. Please log in.' }, 409);
    }

    const { hash, salt } = hashPassword(password);
    const insert = db.prepare(`
      INSERT INTO users (name, email, password_hash, salt, role, phone, travel_style, preferred_currency, bio, status)
      VALUES (?, ?, ?, ?, 'user', ?, ?, ?, '', 'active')
    `);

    const result = insert.run(
      sanitizeString(name),
      cleanEmail,
      hash,
      salt,
      phone ? sanitizeString(phone) : '',
      travelStyle || 'Explorer',
      preferredCurrency || 'INR'
    );

    const userId = result.lastInsertRowid;
    const user = db.prepare('SELECT id, name, email, role, phone, travel_style, preferred_currency, bio, status FROM users WHERE id = ?').get(userId);
    const token = generateToken({ userId: user.id, email: user.email, role: user.role });

    // Send Welcome Email to newly registered user
    try {
      const welcomeSubject = 'Welcome to TripNext! Your Account is Ready';
      const welcomeBody = `
        <h3 style="color: #2563eb;">Welcome to TripNext, ${user.name}!</h3>
        <p>Your account has been successfully created. We are excited to help you plan, budget, and explore incredible destinations.</p>
        <div style="background: #f1f5f9; padding: 15px; border-radius: 6px; margin: 15px 0;">
          <p style="margin: 0 0 5px 0;"><strong>Registered Email:</strong> ${user.email}</p>
          <p style="margin: 0 0 5px 0;"><strong>Phone:</strong> ${user.phone || '+91'}</p>
          <p style="margin: 0;"><strong>Currency Standard:</strong> ₹ INR (Indian Rupee)</p>
        </div>
        <h4>What you can do with TripNext:</h4>
        <ul>
          <li><strong>Plan Trips:</strong> Generate day-wise smart itineraries across 12 destinations.</li>
          <li><strong>Track Expenses:</strong> Monitor daily spending with budget threshold alerts in INR.</li>
          <li><strong>Book Services:</strong> Reserve accommodations, transport, and guided tours.</li>
          <li><strong>Email Dispatch:</strong> Share itineraries and receive booking confirmations directly in your TripNext inbox.</li>
        </ul>
        <p>Happy Journey!</p>
        <p><strong>The TripNext Team</strong></p>
      `;

      db.prepare(`
        INSERT INTO emails (user_id, sender, recipient, subject, body_html, status, email_type, is_read)
        VALUES (?, 'welcome@tripnext.com', ?, ?, ?, 'Delivered', 'Welcome', 0)
      `).run(user.id, user.email, welcomeSubject, welcomeBody);
    } catch (e) {
      console.error('[Welcome Email Error]', e);
    }

    logSystemAction(userId, 'USER_REGISTER', `New user registered: ${cleanEmail}`);

    return res.json({
      success: true,
      message: 'Registration successful! Welcome to TripNext.',
      token,
      user
    }, 201);
  }

  // 2. POST /api/auth/login (Includes "Validate Credentials")
  if (pathname === '/api/auth/login' && method === 'POST') {
    const { email, password } = body;

    if (!email || !password) {
      return res.json({ error: 'Email and password are required.' }, 400);
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);

    if (!user) {
      logSystemAction(null, 'LOGIN_FAILED', `Failed login attempt for nonexistent user: ${cleanEmail}`);
      return res.json({ error: 'Invalid email or password.' }, 401);
    }

    if (user.status === 'suspended') {
      logSystemAction(user.id, 'LOGIN_BLOCKED', `Suspended user attempted login: ${cleanEmail}`);
      return res.json({ error: 'Your account is suspended. Please contact the administrator.' }, 403);
    }

    const isValid = verifyPassword(password, user.password_hash, user.salt);
    if (!isValid) {
      logSystemAction(user.id, 'LOGIN_FAILED', `Invalid password attempt for: ${cleanEmail}`);
      return res.json({ error: 'Invalid email or password.' }, 401);
    }

    const token = generateToken({ userId: user.id, email: user.email, role: user.role });
    logSystemAction(user.id, 'USER_LOGIN', `User logged in: ${cleanEmail}`);

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      travel_style: user.travel_style,
      preferred_currency: user.preferred_currency,
      bio: user.bio,
      status: user.status,
      created_at: user.created_at
    };

    return res.json({
      success: true,
      message: 'Authentication successful.',
      token,
      user: safeUser
    });
  }

  // 3. GET /api/auth/me (Validate Current Session)
  if (pathname === '/api/auth/me' && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    return res.json({
      success: true,
      user: auth.user
    });
  }

  return null; // Not handled
}

module.exports = { handleAuthRoutes };
