// Admin Operations: Manage Users, Destinations, Recommendations & Platform Stats (Supabase Edition)
const { getSupabase, hashPassword } = require('../db/supabase');
const { requireAdmin, logSystemAction } = require('../middleware/auth');
const { sanitizeString } = require('../middleware/validator');

async function handleAdminRoutes(req, res, pathname, method, body, query) {
  if (!pathname.startsWith('/api/admin')) return null;

  const adminAuth = await requireAdmin(req);
  if (adminAuth.error) return res.json({ error: adminAuth.error }, adminAuth.status);

  const supabase = getSupabase();

  // 1. GET /api/admin/users
  if (pathname === '/api/admin/users' && method === 'GET') {
    const search = (query.search || '').toLowerCase();
    const [{ data: usersList }, { data: itins }, { data: bookings }, { data: expenses }] = await Promise.all([
      supabase.from('users').select('id, name, email, role, phone, travel_style, status, created_at').order('id', { ascending: false }),
      supabase.from('itineraries').select('user_id'),
      supabase.from('bookings').select('user_id'),
      supabase.from('expenses').select('user_id, amount')
    ]);

    const tripsByU = {};
    (itins || []).forEach(r => { tripsByU[r.user_id] = (tripsByU[r.user_id] || 0) + 1; });
    const bkByU = {};
    (bookings || []).forEach(r => { bkByU[r.user_id] = (bkByU[r.user_id] || 0) + 1; });
    const expByU = {};
    (expenses || []).forEach(r => { expByU[r.user_id] = (expByU[r.user_id] || 0) + Number(r.amount || 0); });

    let users = (usersList || []).map(u => ({
      ...u,
      trips_count: tripsByU[u.id] || 0,
      bookings_count: bkByU[u.id] || 0,
      total_expenses_recorded: expByU[u.id] || 0
    }));

    if (search) {
      users = users.filter(u => (u.name || '').toLowerCase().includes(search) || (u.email || '').toLowerCase().includes(search));
    }

    return res.json({ success: true, users });
  }

  // 2. PUT & DELETE /api/admin/users/:id
  const userMatch = pathname.match(/^\/api\/admin\/users\/(\d+)$/);
  if (userMatch && method === 'PUT') {
    const targetUserId = parseInt(userMatch[1], 10);
    const { role, status, resetPassword } = body;

    const { data: existing } = await supabase.from('users').select('id, email').eq('id', targetUserId).maybeSingle();
    if (!existing) return res.json({ error: 'User not found.' }, 404);

    if (role && !['user', 'admin'].includes(role)) return res.json({ error: 'Invalid role.' }, 400);
    if (status && !['active', 'suspended'].includes(status)) return res.json({ error: 'Invalid status.' }, 400);

    const updates = {};
    if (role) updates.role = role;
    if (status) updates.status = status;
    if (resetPassword) {
      const { hash, salt } = hashPassword(resetPassword);
      updates.password_hash = hash;
      updates.salt = salt;
    }

    await supabase.from('users').update(updates).eq('id', targetUserId);
    await logSystemAction(req.user.id, 'ADMIN_USER_UPDATED', `Admin updated user #${targetUserId} (${existing.email})`);
    return res.json({ success: true, message: 'User account updated successfully.' });
  }

  if (userMatch && method === 'DELETE') {
    const targetUserId = parseInt(userMatch[1], 10);
    if (targetUserId === req.user.id) {
      return res.json({ error: 'Administrators cannot delete their own active account.' }, 400);
    }
    await supabase.from('users').delete().eq('id', targetUserId);
    await logSystemAction(req.user.id, 'ADMIN_USER_DELETED', `Admin deleted user #${targetUserId}`);
    return res.json({ success: true, message: 'User and all associated data permanently removed.' });
  }

  // 3. POST /api/admin/destinations
  if (pathname === '/api/admin/destinations' && method === 'POST') {
    const { name, country, description, bestSeason, avgDailyBudget, lat, lng, imageUrl, tags } = body;
    if (!name || !country || lat === undefined || lng === undefined) {
      return res.json({ error: 'Name, Country, Latitude, and Longitude are required.' }, 400);
    }

    const { data: inserted, error } = await supabase
      .from('destinations')
      .insert({
        name: sanitizeString(name),
        country: sanitizeString(country),
        description: description ? sanitizeString(description) : '',
        best_season: bestSeason || 'Year-round',
        avg_daily_budget: parseFloat(avgDailyBudget) || 4500.0,
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        image_url: imageUrl || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80',
        tags: JSON.stringify(Array.isArray(tags) ? tags : ['Popular'])
      })
      .select('id')
      .single();

    if (error) return res.json({ error: error.message }, 500);
    await logSystemAction(req.user.id, 'ADMIN_DESTINATION_CREATED', `Added destination: ${name}, ${country}`);
    return res.json({ success: true, message: 'Destination added successfully.', destinationId: inserted.id }, 201);
  }

  // 4. DELETE /api/admin/destinations/:id
  const destMatch = pathname.match(/^\/api\/admin\/destinations\/(\d+)$/);
  if (destMatch && method === 'DELETE') {
    const id = parseInt(destMatch[1], 10);
    await supabase.from('destinations').delete().eq('id', id);
    await logSystemAction(req.user.id, 'ADMIN_DESTINATION_DELETED', `Deleted destination #${id}`);
    return res.json({ success: true, message: 'Destination deleted successfully.' });
  }

  // 5. POST /api/admin/recommendations
  if (pathname === '/api/admin/recommendations' && method === 'POST') {
    const { destinationId, title, category, description, estimatedCost, rating, lat, lng, openingHours } = body;
    if (!destinationId || !title || !category) {
      return res.json({ error: 'Destination, title, and category are required.' }, 400);
    }

    const { data: inserted, error } = await supabase
      .from('recommendations')
      .insert({
        destination_id: parseInt(destinationId, 10),
        title: sanitizeString(title),
        category,
        description: description ? sanitizeString(description) : '',
        estimated_cost: parseFloat(estimatedCost) || 0,
        rating: parseFloat(rating) || 4.5,
        lat: lat ? parseFloat(lat) : null,
        lng: lng ? parseFloat(lng) : null,
        opening_hours: openingHours || '09:00 - 18:00'
      })
      .select('id')
      .single();

    if (error) return res.json({ error: error.message }, 500);
    await logSystemAction(req.user.id, 'ADMIN_REC_CREATED', `Added recommendation: ${title}`);
    return res.json({ success: true, message: 'Recommendation added successfully.', id: inserted.id }, 201);
  }

  // 6. GET /api/admin/stats
  if (pathname === '/api/admin/stats' && method === 'GET') {
    const [{ count: totalUsers }, { data: trips }, { data: bookings }, { data: expenses }, { data: logs }] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }),
      supabase.from('itineraries').select('destination, budget_limit'),
      supabase.from('bookings').select('total_price'),
      supabase.from('expenses').select('category, amount'),
      supabase.from('system_logs').select('*, users(email)').order('created_at', { ascending: false }).limit(15)
    ]);

    const bookingValue = (bookings || []).reduce((s, b) => s + Number(b.total_price || 0), 0);
    const totalExpenses = (expenses || []).reduce((s, e) => s + Number(e.amount || 0), 0);

    const destAgg = {};
    (trips || []).forEach(t => {
      if (!destAgg[t.destination]) destAgg[t.destination] = { destination: t.destination, trip_count: 0, total_budget_committed: 0 };
      destAgg[t.destination].trip_count += 1;
      destAgg[t.destination].total_budget_committed += Number(t.budget_limit || 0);
    });
    const popularDestinations = Object.values(destAgg).sort((a, b) => b.trip_count - a.trip_count).slice(0, 5);

    const catAgg = {};
    (expenses || []).forEach(e => {
      if (!catAgg[e.category]) catAgg[e.category] = { category: e.category, total_spent: 0, count: 0 };
      catAgg[e.category].total_spent += Number(e.amount || 0);
      catAgg[e.category].count += 1;
    });
    const categoryStats = Object.values(catAgg).sort((a, b) => b.total_spent - a.total_spent);

    const recentLogs = (logs || []).map(l => ({
      ...l,
      user_email: l.users ? l.users.email : 'system'
    }));

    return res.json({
      success: true,
      metrics: {
        totalUsers: totalUsers || 0,
        totalTrips: (trips || []).length,
        totalBookings: (bookings || []).length,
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
