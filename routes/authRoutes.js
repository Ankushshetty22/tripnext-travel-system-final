// Authentication Routes: Register, Login, Validate Credentials (Supabase Edition)
const { getSupabase, hashPassword, verifyPassword } = require('../db/supabase');
const { generateToken, authenticate, logSystemAction } = require('../middleware/auth');
const { isValidEmail, sanitizeString } = require('../middleware/validator');

async function handleAuthRoutes(req, res, pathname, method, body) {
  const supabase = getSupabase();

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
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (existing) {
      return res.json({ error: 'An account with this email already exists. Please log in.' }, 409);
    }

    const { hash, salt } = hashPassword(password);
    const { data: user, error: insertErr } = await supabase
      .from('users')
      .insert({
        name: sanitizeString(name),
        email: cleanEmail,
        password_hash: hash,
        salt,
        role: 'user',
        phone: phone ? sanitizeString(phone) : '',
        travel_style: travelStyle || 'Explorer',
        preferred_currency: preferredCurrency || 'INR',
        bio: '',
        status: 'active'
      })
      .select('id, name, email, role, phone, travel_style, preferred_currency, bio, status')
      .single();

    if (insertErr) {
      return res.json({ error: 'Registration failed: ' + insertErr.message }, 500);
    }

    const token = generateToken({ userId: user.id, email: user.email, role: user.role });

    try {
      await supabase.from('emails').insert({
        user_id: user.id,
        sender: 'welcome@tripnext.com',
        recipient: user.email,
        subject: 'Welcome to TripNext! Your Account is Ready',
        body_html: `
          <h3 style="color: #2563eb;">Welcome to TripNext, ${user.name}!</h3>
          <p>Your account has been successfully created on TripNext (Supabase Cloud).</p>
          <div style="background: #f1f5f9; padding: 15px; border-radius: 6px; margin: 15px 0;">
            <p style="margin: 0 0 5px 0;"><strong>Registered Email:</strong> ${user.email}</p>
            <p style="margin: 0 0 5px 0;"><strong>Phone:</strong> ${user.phone || '+91'}</p>
            <p style="margin: 0;"><strong>Currency Standard:</strong> ₹ INR (Indian Rupee)</p>
          </div>
          <p>Happy Journey!<br><strong>The TripNext Team</strong></p>
        `,
        status: 'Delivered',
        email_type: 'Welcome',
        is_read: 0
      });
    } catch (e) {
      console.error('[Welcome Email Error]', e.message);
    }

    await logSystemAction(user.id, 'USER_REGISTER', `New user registered: ${cleanEmail}`);

    return res.json({
      success: true,
      message: 'Registration successful! Welcome to TripNext.',
      token,
      user
    }, 201);
  }

  // 2. POST /api/auth/login
  if (pathname === '/api/auth/login' && method === 'POST') {
    const { email, password } = body;

    if (!email || !password) {
      return res.json({ error: 'Email and password are required.' }, 400);
    }

    const cleanEmail = email.trim().toLowerCase();
    const { data: user } = await supabase
      .from('users')
      .select('*')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (!user) {
      await logSystemAction(null, 'LOGIN_FAILED', `Failed login attempt for nonexistent user: ${cleanEmail}`);
      return res.json({ error: 'Invalid email or password.' }, 401);
    }

    if (user.status === 'suspended') {
      await logSystemAction(user.id, 'LOGIN_BLOCKED', `Suspended user attempted login: ${cleanEmail}`);
      return res.json({ error: 'Your account is suspended. Please contact the administrator.' }, 403);
    }

    const isValid = verifyPassword(password, user.password_hash, user.salt);
    if (!isValid) {
      await logSystemAction(user.id, 'LOGIN_FAILED', `Invalid password attempt for: ${cleanEmail}`);
      return res.json({ error: 'Invalid email or password.' }, 401);
    }

    const token = generateToken({ userId: user.id, email: user.email, role: user.role });
    await logSystemAction(user.id, 'USER_LOGIN', `User logged in: ${cleanEmail}`);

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

  // 3. GET /api/auth/me
  if (pathname === '/api/auth/me' && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    return res.json({ success: true, user: auth.user });
  }

  return null;
}

module.exports = { handleAuthRoutes };
