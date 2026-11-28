// Profile Management Routes: View profile, Update profile details, Change password
const { db, hashPassword, verifyPassword } = require('../db/database');
const { authenticate, logSystemAction } = require('../middleware/auth');
const { sanitizeString } = require('../middleware/validator');

function handleProfileRoutes(req, res, pathname, method, body) {
  // 1. GET /api/profile
  if (pathname === '/api/profile' && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    // Fetch user trip stats
    const tripStats = db.prepare(`
      SELECT 
        COUNT(id) as total_trips,
        COALESCE(SUM(budget_limit), 0) as total_budget
      FROM itineraries WHERE user_id = ?
    `).get(auth.user.id);

    const bookingStats = db.prepare(`
      SELECT 
        COUNT(id) as total_bookings,
        COALESCE(SUM(total_price), 0) as total_booking_spend
      FROM bookings WHERE user_id = ?
    `).get(auth.user.id);

    const expenseStats = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total_expenses
      FROM expenses WHERE user_id = ?
    `).get(auth.user.id);

    return res.json({
      success: true,
      profile: auth.user,
      stats: {
        totalTrips: tripStats.total_trips,
        totalBudget: tripStats.total_budget,
        totalBookings: bookingStats.total_bookings,
        totalExpenses: expenseStats.total_expenses
      }
    });
  }

  // 2. PUT /api/profile (Update profile details)
  if (pathname === '/api/profile' && method === 'PUT') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { name, phone, travel_style, preferred_currency, bio } = body;

    if (!name || !name.trim()) {
      return res.json({ error: 'Name cannot be empty.' }, 400);
    }

    db.prepare(`
      UPDATE users 
      SET name = ?, phone = ?, travel_style = ?, preferred_currency = ?, bio = ?
      WHERE id = ?
    `).run(
      sanitizeString(name),
      phone ? sanitizeString(phone) : '',
      travel_style || 'Explorer',
      preferred_currency || 'USD',
      bio ? sanitizeString(bio) : '',
      auth.user.id
    );

    const updatedUser = db.prepare('SELECT id, name, email, role, phone, travel_style, preferred_currency, bio, status, created_at FROM users WHERE id = ?').get(auth.user.id);

    logSystemAction(auth.user.id, 'PROFILE_UPDATED', `User profile updated: ${auth.user.email}`);

    return res.json({
      success: true,
      message: 'Profile details updated successfully.',
      user: updatedUser
    });
  }

  // 3. PUT /api/profile/password
  if (pathname === '/api/profile/password' && method === 'PUT') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
      return res.json({ error: 'Current password and new password are required.' }, 400);
    }

    if (newPassword.length < 6) {
      return res.json({ error: 'New password must be at least 6 characters long.' }, 400);
    }

    const fullUser = db.prepare('SELECT password_hash, salt FROM users WHERE id = ?').get(auth.user.id);
    const isMatch = verifyPassword(currentPassword, fullUser.password_hash, fullUser.salt);

    if (!isMatch) {
      return res.json({ error: 'Incorrect current password.' }, 400);
    }

    const { hash, salt } = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, salt = ? WHERE id = ?').run(hash, salt, auth.user.id);

    logSystemAction(auth.user.id, 'PASSWORD_CHANGED', `User changed password: ${auth.user.email}`);

    return res.json({
      success: true,
      message: 'Password changed successfully.'
    });
  }

  return null;
}

module.exports = { handleProfileRoutes };
