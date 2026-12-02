// Expense Management & Budget Limit Routes (Supabase Edition)
const { getSupabase } = require('../db/supabase');
const { authenticate, logSystemAction } = require('../middleware/auth');
const { validateExpense, sanitizeString } = require('../middleware/validator');

async function handleExpenseRoutes(req, res, pathname, method, body) {
  const supabase = getSupabase();

  // 1. GET /api/expenses/report/:itineraryId
  const reportMatch = pathname.match(/^\/api\/expenses\/report\/(\d+)$/);
  if (reportMatch && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(reportMatch[1], 10);
    const { data: itinerary } = await supabase
      .from('itineraries')
      .select('*')
      .eq('id', itineraryId)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!itinerary) return res.json({ error: 'Itinerary not found or access denied.' }, 404);

    const [{ data: expenses }, { data: budgetRow }] = await Promise.all([
      supabase.from('expenses').select('*').eq('itinerary_id', itineraryId).order('expense_date', { ascending: false }).order('id', { ascending: false }),
      supabase.from('budget_limits').select('*').eq('itinerary_id', itineraryId).maybeSingle()
    ]);

    const budget = budgetRow || {
      total_limit: itinerary.budget_limit,
      stay_limit: itinerary.budget_limit * 0.45,
      transport_limit: itinerary.budget_limit * 0.20,
      food_limit: itinerary.budget_limit * 0.20,
      activities_limit: itinerary.budget_limit * 0.10,
      other_limit: itinerary.budget_limit * 0.05,
      alert_threshold: 80.0
    };

    const categoryTotals = { Stay: 0, Transport: 0, Food: 0, Activities: 0, Shopping: 0, Miscellaneous: 0 };
    let totalSpent = 0;
    (expenses || []).forEach(e => {
      const cat = e.category || 'Miscellaneous';
      categoryTotals[cat] = (categoryTotals[cat] || 0) + Number(e.amount || 0);
      totalSpent += Number(e.amount || 0);
    });

    const remainingBudget = Math.max(0, budget.total_limit - totalSpent);
    const percentageUsed = budget.total_limit > 0 ? (totalSpent / budget.total_limit) * 100 : 0;

    let budgetHealth = 'Healthy';
    if (percentageUsed >= 100) budgetHealth = 'Exceeded';
    else if (percentageUsed >= (budget.alert_threshold || 80)) budgetHealth = 'Warning';

    return res.json({
      success: true,
      itineraryTitle: itinerary.title,
      destination: itinerary.destination,
      totalLimit: budget.total_limit,
      totalSpent,
      remainingBudget,
      percentageUsed: parseFloat(percentageUsed.toFixed(1)),
      budgetHealth,
      alertThreshold: budget.alert_threshold,
      categoryLimits: {
        Stay: budget.stay_limit,
        Transport: budget.transport_limit,
        Food: budget.food_limit,
        Activities: budget.activities_limit,
        Other: budget.other_limit
      },
      categoryTotals,
      transactions: expenses || []
    });
  }

  // 2. POST /api/expenses
  if (pathname === '/api/expenses' && method === 'POST') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const validation = validateExpense(body);
    if (!validation.valid) return res.json({ error: validation.errors.join(' ') }, 400);

    const { itineraryId, title, category, amount, currency, expenseDate, paymentMethod, notes } = body;
    if (!itineraryId) return res.json({ error: 'Associated itinerary ID is required.' }, 400);

    const { data: itin } = await supabase
      .from('itineraries')
      .select('id')
      .eq('id', itineraryId)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!itin) return res.json({ error: 'Itinerary not found or access denied.' }, 404);

    const { data: inserted, error } = await supabase
      .from('expenses')
      .insert({
        user_id: auth.user.id,
        itinerary_id: parseInt(itineraryId, 10),
        title: sanitizeString(title),
        category,
        amount: parseFloat(amount),
        currency: currency || 'INR',
        expense_date: expenseDate,
        payment_method: paymentMethod || 'UPI / NetBanking',
        notes: notes ? sanitizeString(notes) : ''
      })
      .select('id')
      .single();

    if (error) return res.json({ error: error.message }, 500);

    await logSystemAction(auth.user.id, 'EXPENSE_ADDED', `Logged expense: ${title} (₹${amount})`);
    return res.json({ success: true, message: 'Expense recorded successfully.', expenseId: inserted.id }, 201);
  }

  // 3. PUT & DELETE /api/expenses/:id
  const expMatch = pathname.match(/^\/api\/expenses\/(\d+)$/);
  if (expMatch && method === 'PUT') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const expenseId = parseInt(expMatch[1], 10);
    const { data: existing } = await supabase.from('expenses').select('id').eq('id', expenseId).eq('user_id', auth.user.id).maybeSingle();
    if (!existing) return res.json({ error: 'Expense record not found.' }, 404);

    const updates = {};
    if (body.title) updates.title = sanitizeString(body.title);
    if (body.category) updates.category = body.category;
    if (body.amount) updates.amount = parseFloat(body.amount);
    if (body.expenseDate) updates.expense_date = body.expenseDate;
    if (body.paymentMethod) updates.payment_method = body.paymentMethod;
    if (body.notes !== undefined) updates.notes = sanitizeString(body.notes);

    await supabase.from('expenses').update(updates).eq('id', expenseId).eq('user_id', auth.user.id);
    return res.json({ success: true, message: 'Expense record updated.' });
  }

  if (expMatch && method === 'DELETE') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const expenseId = parseInt(expMatch[1], 10);
    const { data: existing } = await supabase.from('expenses').select('id').eq('id', expenseId).eq('user_id', auth.user.id).maybeSingle();
    if (!existing) return res.json({ error: 'Expense record not found.' }, 404);

    await supabase.from('expenses').delete().eq('id', expenseId);
    await logSystemAction(auth.user.id, 'EXPENSE_DELETED', `Deleted expense #${expenseId}`);
    return res.json({ success: true, message: 'Expense record deleted.' });
  }

  // 4. GET & PUT /api/expenses/budget/:itineraryId
  const bgtMatch = pathname.match(/^\/api\/expenses\/budget\/(\d+)$/);
  if (bgtMatch && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(bgtMatch[1], 10);
    const { data: budget } = await supabase.from('budget_limits').select('*').eq('itinerary_id', itineraryId).maybeSingle();
    return res.json({ success: true, budget: budget || null });
  }

  if (bgtMatch && method === 'PUT') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(bgtMatch[1], 10);
    const { data: itin } = await supabase.from('itineraries').select('id').eq('id', itineraryId).eq('user_id', auth.user.id).maybeSingle();
    if (!itin) return res.json({ error: 'Itinerary not found or access denied.' }, 404);

    const { totalLimit, stayLimit, transportLimit, foodLimit, activitiesLimit, otherLimit, alertThreshold } = body;
    const tot = parseFloat(totalLimit);
    if (isNaN(tot) || tot <= 0) return res.json({ error: 'Total budget limit must be a positive number.' }, 400);

    await supabase.from('budget_limits').upsert({
      itinerary_id: itineraryId,
      total_limit: tot,
      stay_limit: parseFloat(stayLimit) || 0,
      transport_limit: parseFloat(transportLimit) || 0,
      food_limit: parseFloat(foodLimit) || 0,
      activities_limit: parseFloat(activitiesLimit) || 0,
      other_limit: parseFloat(otherLimit) || 0,
      alert_threshold: parseFloat(alertThreshold) || 80.0,
      updated_at: new Date().toISOString()
    }, { onConflict: 'itinerary_id' });

    await supabase.from('itineraries').update({ budget_limit: tot }).eq('id', itineraryId);
    await logSystemAction(auth.user.id, 'BUDGET_UPDATED', `Updated budget limit for itinerary #${itineraryId} to ₹${tot}`);

    return res.json({ success: true, message: 'Budget limits and alert thresholds updated successfully.' });
  }

  return null;
}

module.exports = { handleExpenseRoutes };
