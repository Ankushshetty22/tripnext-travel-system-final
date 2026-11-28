// Admin Operations: Manage Users, Manage Destinations & Recommendations, Track Expenses & Reports
const { db, hashPassword } = require('../db/database');
const { requireAdmin, logSystemAction } = require('../middleware/auth');
const { sanitizeString, isValidEmail } = require('../middleware/validator');

function handleAdminRoutes(req, res, pathname, method, body, query) {
  if (!pathname.startsWith('/api/admin')) return null;

  // Enforce administrative privileges on all admin endpoints
  const adminAuth = requireAdmin(req);
  if (adminAuth.error) return res.json({ error: adminAuth.error }, adminAuth.status);

  // 1. GET /api/admin/users (Manage Users - List)
  if (pathname === '/api/admin/users' && method === 'GET') {
    const search = query.search || '';
    let sql = `
      SELECT 
        u.id, u.name, u.email, u.role, u.phone, u.travel_style, u.status, u.created_at,
        COUNT(DISTINCT i.id) as trips_count,
        COUNT(DISTINCT b.id) as bookings_count,
        COALESCE(SUM(e.amount), 0) as total_expenses_recorded
      FROM users u
      LEFT JOIN itineraries i ON i.user_id = u.id
      LEFT JOIN bookings b ON b.user_id = u.id
      LEFT JOIN expenses e ON e.user_id = u.id
      WHERE 1=1
    `;
    const params = [];
    if (search) {
      sql += ` AND (u.name LIKE ? OR u.email LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }
    sql += ` GROUP BY u.id ORDER BY u.id DESC`;

    const users = db.prepare(sql).all(...params);
    return res.json({ success: true, users });
  }

  // 2. PUT /api/admin/users/:id (Manage Users - Update role or status)
  const userMatch = pathname.match(/^\/api\/admin\/users\/(\d+)$/);
  if (userMatch && method === 'PUT') {
    const targetUserId = parseInt(userMatch[1]);
    const { role, status, resetPassword } = body;

    const existing = db.prepare('SELECT id, email FROM users WHERE id = ?').get(targetUserId);
    if (!existing) {
      return res.json({ error: 'User not found.' }, 404);
    }

    if (role && !['user', 'admin'].includes(role)) {
      return res.json({ error: 'Invalid role. Must be user or admin.' }, 400);
    }

    if (status && !['active', 'suspended'].includes(status)) {
      return res.json({ error: 'Invalid status. Must be active or suspended.' }, 400);
    }

    if (role) {
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, targetUserId);
    }
    if (status) {
      db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, targetUserId);
    }
    if (resetPassword) {
      const { hash, salt } = hashPassword(resetPassword);
      db.prepare('UPDATE users SET password_hash = ?, salt = ? WHERE id = ?').run(hash, salt, targetUserId);
    }

    logSystemAction(req.user.id, 'ADMIN_USER_UPDATED', `Admin updated user #${targetUserId} (${existing.email})`);

    return res.json({
      success: true,
      message: 'User account updated successfully.'
    });
  }

  // 3. DELETE /api/admin/users/:id (Manage Users - Delete)
  if (userMatch && method === 'DELETE') {
    const targetUserId = parseInt(userMatch[1]);
    if (targetUserId === req.user.id) {
      return res.json({ error: 'Administrators cannot delete their own active account.' }, 400);
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(targetUserId);
    logSystemAction(req.user.id, 'ADMIN_USER_DELETED', `Admin deleted user #${targetUserId}`);

    return res.json({
      success: true,
      message: 'User and all associated data permanently removed.'
    });
  }

  // 4. POST /api/admin/destinations (Manage Destinations - Add)
  if (pathname === '/api/admin/destinations' && method === 'POST') {
    const { name, country, description, bestSeason, avgDailyBudget, lat, lng, imageUrl, tags } = body;

    if (!name || !country || lat === undefined || lng === undefined) {
      return res.json({ error: 'Name, Country, Latitude, and Longitude are required.' }, 400);
    }

    const insert = db.prepare(`
      INSERT INTO destinations (name, country, description, best_season, avg_daily_budget, lat, lng, image_url, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = insert.run(
      sanitizeString(name),
      sanitizeString(country),
      description ? sanitizeString(description) : '',
      bestSeason || 'Year-round',
      parseFloat(avgDailyBudget) || 150.0,
      parseFloat(lat),
      parseFloat(lng),
      imageUrl || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80',
      JSON.stringify(Array.isArray(tags) ? tags : ['Popular'])
    );

    logSystemAction(req.user.id, 'ADMIN_DESTINATION_CREATED', `Added destination: ${name}, ${country}`);

    return res.json({
      success: true,
      message: 'Destination added successfully.',
      destinationId: result.lastInsertRowid
    }, 201);
  }

  // 5. DELETE /api/admin/destinations/:id (Manage Destinations - Delete)
  const destMatch = pathname.match(/^\/api\/admin\/destinations\/(\d+)$/);
  if (destMatch && method === 'DELETE') {
    const id = parseInt(destMatch[1]);
    db.prepare('DELETE FROM destinations WHERE id = ?').run(id);
    logSystemAction(req.user.id, 'ADMIN_DESTINATION_DELETED', `Deleted destination #${id}`);

    return res.json({
      success: true,
      message: 'Destination deleted successfully.'
    });
  }

  // 6. POST /api/admin/recommendations (Manage Recommendations - Add)
  if (pathname === '/api/admin/recommendations' && method === 'POST') {
    const { destinationId, title, category, description, estimatedCost, rating, lat, lng, openingHours } = body;

    if (!destinationId || !title || !category) {
      return res.json({ error: 'Destination, title, and category are required.' }, 400);
    }

    const insert = db.prepare(`
      INSERT INTO recommendations (destination_id, title, category, description, estimated_cost, rating, lat, lng, opening_hours)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const resRec = insert.run(
      parseInt(destinationId),
      sanitizeString(title),
      category,
      description ? sanitizeString(description) : '',
      parseFloat(estimatedCost) || 0,
      parseFloat(rating) || 4.5,
      lat ? parseFloat(lat) : null,
      lng ? parseFloat(lng) : null,
      openingHours || '09:00 - 18:00'
    );

    logSystemAction(req.user.id, 'ADMIN_REC_CREATED', `Added recommendation: ${title}`);

    return res.json({
      success: true,
      message: 'Recommendation added successfully.',
      id: resRec.lastInsertRowid
    }, 201);
  }

  // 7. GET /api/admin/stats (Track Expenses and Reports)
  if (pathname === '/api/admin/stats' && method === 'GET') {
    const totalUsers = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
    const totalTrips = db.prepare('SELECT COUNT(*) as c FROM itineraries').get().c;
    const totalBookings = db.prepare('SELECT COUNT(*) as c FROM bookings').get().c;
    const bookingValue = db.prepare('SELECT COALESCE(SUM(total_price), 0) as s FROM bookings').get().s;
    const totalExpenses = db.prepare('SELECT COALESCE(SUM(amount), 0) as s FROM expenses').get().s;

    // Popular destinations
    const popularDestinations = db.prepare(`
      SELECT destination, COUNT(id) as trip_count, COALESCE(SUM(budget_limit), 0) as total_budget_committed
      FROM itineraries
      GROUP BY destination
      ORDER BY trip_count DESC
      LIMIT 5
    `).all();

    // Category distribution platform-wide
    const categoryStats = db.prepare(`
      SELECT category, COALESCE(SUM(amount), 0) as total_spent, COUNT(id) as count
      FROM expenses
      GROUP BY category
      ORDER BY total_spent DESC
    `).all();

    // Recent system logs
    const recentLogs = db.prepare(`
      SELECT l.*, u.email as user_email
      FROM system_logs l
      LEFT JOIN users u ON u.id = l.user_id
      ORDER BY l.created_at DESC
      LIMIT 15
    `).all();

    return res.json({
      success: true,
      metrics: {
        totalUsers,
        totalTrips,
        totalBookings,
        totalBookingValue: bookingValue,
        totalExpensesTracked: totalExpenses
      },
      popularDestinations,
      categoryStats,
      recentLogs
    });
  }

  return null;
}

module.exports = { handleAdminRoutes };
