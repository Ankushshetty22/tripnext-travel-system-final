// Profile Management Routes (Supabase Edition)
const { getSupabase, hashPassword, verifyPassword } = require('../db/supabase');
const { authenticate, logSystemAction } = require('../middleware/auth');
const { sanitizeString } = require('../middleware/validator');

async function handleProfileRoutes(req, res, pathname, method, body) {
  const supabase = getSupabase();

  // 1. GET /api/profile
  if (pathname === '/api/profile' && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const [{ data: trips }, { data: bookings }, { data: expenses }] = await Promise.all([
      supabase.from('itineraries').select('budget_limit').eq('user_id', auth.user.id),
      supabase.from('bookings').select('total_price').eq('user_id', auth.user.id),
      supabase.from('expenses').select('amount').eq('user_id', auth.user.id)
    ]);

    const totalBudget = (trips || []).reduce((s, r) => s + Number(r.budget_limit || 0), 0);
    const totalExpenses = (expenses || []).reduce((s, r) => s + Number(r.amount || 0), 0);

    return res.json({
      success: true,
      profile: auth.user,
      stats: {
        totalTrips: (trips || []).length,
        totalBudget,
        totalBookings: (bookings || []).length,
        totalExpenses
      }
    });
  }

  // 2. PUT /api/profile
  if (pathname === '/api/profile' && method === 'PUT') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { name, phone, travel_style, preferred_currency, bio } = body;
    if (!name || !name.trim()) {
      return res.json({ error: 'Name cannot be empty.' }, 400);
    }

    const { data: updatedUser, error } = await supabase
      .from('users')
      .update({
        name: sanitizeString(name),
        phone: phone ? sanitizeString(phone) : '',
        travel_style: travel_style || 'Explorer',
        preferred_currency: preferred_currency || 'INR',
        bio: bio ? sanitizeString(bio) : ''
      })
      .eq('id', auth.user.id)
      .select('id, name, email, role, phone, travel_style, preferred_currency, bio, status, created_at')
      .single();

    if (error) return res.json({ error: error.message }, 500);

    await logSystemAction(auth.user.id, 'PROFILE_UPDATED', `User profile updated: ${auth.user.email}`);
    return res.json({ success: true, message: 'Profile details updated successfully.', user: updatedUser });
  }

  // 3. PUT /api/profile/password
  if (pathname === '/api/profile/password' && method === 'PUT') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { currentPassword, newPassword } = body;
    if (!currentPassword || !newPassword) {
      return res.json({ error: 'Current password and new password are required.' }, 400);
    }
    if (newPassword.length < 6) {
      return res.json({ error: 'New password must be at least 6 characters long.' }, 400);
    }

    const { data: fullUser } = await supabase
      .from('users')
      .select('password_hash, salt')
      .eq('id', auth.user.id)
      .single();

    if (!verifyPassword(currentPassword, fullUser.password_hash, fullUser.salt)) {
      return res.json({ error: 'Incorrect current password.' }, 400);
    }

    const { hash, salt } = hashPassword(newPassword);
    await supabase.from('users').update({ password_hash: hash, salt }).eq('id', auth.user.id);
    await logSystemAction(auth.user.id, 'PASSWORD_CHANGED', `User changed password: ${auth.user.email}`);

    return res.json({ success: true, message: 'Password changed successfully.' });
  }

  return null;
}

module.exports = { handleProfileRoutes };
