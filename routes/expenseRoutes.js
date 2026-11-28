// Expense Management & Budget Limit Routes
// Use Cases: "Track Expenses", "View Expense Report", "Set Budget limit"
const { db } = require('../db/database');
const { authenticate, logSystemAction } = require('../middleware/auth');
const { validateExpense, sanitizeString } = require('../middleware/validator');

function handleExpenseRoutes(req, res, pathname, method, body, query) {
  // 1. GET /api/expenses/report/:itineraryId (View Expense Report)
  const reportMatch = pathname.match(/^\/api\/expenses\/report\/(\d+)$/);
  if (reportMatch && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(reportMatch[1]);
    const itinerary = db.prepare('SELECT * FROM itineraries WHERE id = ? AND user_id = ?').get(itineraryId, auth.user.id);
    if (!itinerary) {
      return res.json({ error: 'Itinerary not found or access denied.' }, 404);
    }

    const expenses = db.prepare(`
      SELECT * FROM expenses 
      WHERE itinerary_id = ? 
      ORDER BY expense_date DESC, id DESC
    `).all(itineraryId);

    const budget = db.prepare('SELECT * FROM budget_limits WHERE itinerary_id = ?').get(itineraryId) || {
      total_limit: itinerary.budget_limit,
      stay_limit: itinerary.budget_limit * 0.45,
      transport_limit: itinerary.budget_limit * 0.20,
      food_limit: itinerary.budget_limit * 0.20,
      activities_limit: itinerary.budget_limit * 0.10,
      other_limit: itinerary.budget_limit * 0.05,
      alert_threshold: 80.0
    };

    // Aggregate category totals
    const categoryTotals = {
      Stay: 0,
      Transport: 0,
      Food: 0,
      Activities: 0,
      Shopping: 0,
      Miscellaneous: 0
    };

    let totalSpent = 0;
    expenses.forEach(e => {
      const cat = e.category || 'Miscellaneous';
      categoryTotals[cat] = (categoryTotals[cat] || 0) + e.amount;
      totalSpent += e.amount;
    });

    // Budget utilization metrics
    const remainingBudget = Math.max(0, budget.total_limit - totalSpent);
    const percentageUsed = budget.total_limit > 0 ? (totalSpent / budget.total_limit) * 100 : 0;
    
    let budgetHealth = 'Healthy';
    if (percentageUsed >= 100) {
      budgetHealth = 'Exceeded';
    } else if (percentageUsed >= (budget.alert_threshold || 80)) {
      budgetHealth = 'Warning';
    }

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
      transactions: expenses
    });
  }

  // 2. POST /api/expenses (Add new transaction)
  if (pathname === '/api/expenses' && method === 'POST') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const validation = validateExpense(body);
    if (!validation.valid) {
      return res.json({ error: validation.errors.join(' ') }, 400);
    }

    const { itineraryId, title, category, amount, currency, expenseDate, paymentMethod, notes } = body;

    if (!itineraryId) {
      return res.json({ error: 'Associated itinerary ID is required.' }, 400);
    }

    const itin = db.prepare('SELECT id FROM itineraries WHERE id = ? AND user_id = ?').get(itineraryId, auth.user.id);
    if (!itin) {
      return res.json({ error: 'Itinerary not found or access denied.' }, 404);
    }

    const insert = db.prepare(`
      INSERT INTO expenses (user_id, itinerary_id, title, category, amount, currency, expense_date, payment_method, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = insert.run(
      auth.user.id,
      parseInt(itineraryId),
      sanitizeString(title),
      category,
      parseFloat(amount),
      currency || 'INR',
      expenseDate,
      paymentMethod || 'UPI / NetBanking',
      notes ? sanitizeString(notes) : ''
    );

    logSystemAction(auth.user.id, 'EXPENSE_ADDED', `Logged expense: ${title} (₹${amount})`);

    return res.json({
      success: true,
      message: 'Expense recorded successfully.',
      expenseId: result.lastInsertRowid
    }, 201);
  }

  // 3. PUT /api/expenses/:id (Edit transaction)
  const expMatch = pathname.match(/^\/api\/expenses\/(\d+)$/);
  if (expMatch && method === 'PUT') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const expenseId = parseInt(expMatch[1]);
    const existing = db.prepare('SELECT id FROM expenses WHERE id = ? AND user_id = ?').get(expenseId, auth.user.id);
    if (!existing) {
      return res.json({ error: 'Expense record not found.' }, 404);
    }

    const { title, category, amount, expenseDate, paymentMethod, notes } = body;

    db.prepare(`
      UPDATE expenses
      SET title = COALESCE(?, title),
          category = COALESCE(?, category),
          amount = COALESCE(?, amount),
          expense_date = COALESCE(?, expense_date),
          payment_method = COALESCE(?, payment_method),
          notes = COALESCE(?, notes)
      WHERE id = ? AND user_id = ?
    `).run(
      title ? sanitizeString(title) : null,
      category || null,
      amount ? parseFloat(amount) : null,
      expenseDate || null,
      paymentMethod || null,
      notes ? sanitizeString(notes) : null,
      expenseId,
      auth.user.id
    );

    return res.json({
      success: true,
      message: 'Expense record updated.'
    });
  }

  // 4. DELETE /api/expenses/:id (Delete transaction)
  if (expMatch && method === 'DELETE') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const expenseId = parseInt(expMatch[1]);
    const existing = db.prepare('SELECT id, title FROM expenses WHERE id = ? AND user_id = ?').get(expenseId, auth.user.id);
    if (!existing) {
      return res.json({ error: 'Expense record not found.' }, 404);
    }

    db.prepare('DELETE FROM expenses WHERE id = ?').run(expenseId);
    logSystemAction(auth.user.id, 'EXPENSE_DELETED', `Deleted expense #${expenseId}`);

    return res.json({
      success: true,
      message: 'Expense record deleted.'
    });
  }

  // 5. GET /api/expenses/budget/:itineraryId (Set Budget limit - fetch)
  const bgtMatch = pathname.match(/^\/api\/expenses\/budget\/(\d+)$/);
  if (bgtMatch && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(bgtMatch[1]);
    const budget = db.prepare('SELECT * FROM budget_limits WHERE itinerary_id = ?').get(itineraryId);

    return res.json({
      success: true,
      budget: budget || null
    });
  }

  // 6. PUT /api/expenses/budget/:itineraryId (Set Budget limit - update)
  if (bgtMatch && method === 'PUT') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(bgtMatch[1]);
    const itin = db.prepare('SELECT id FROM itineraries WHERE id = ? AND user_id = ?').get(itineraryId, auth.user.id);
    if (!itin) {
      return res.json({ error: 'Itinerary not found or access denied.' }, 404);
    }

    const { totalLimit, stayLimit, transportLimit, foodLimit, activitiesLimit, otherLimit, alertThreshold } = body;
    const tot = parseFloat(totalLimit);

    if (isNaN(tot) || tot <= 0) {
      return res.json({ error: 'Total budget limit must be a positive number.' }, 400);
    }

    db.prepare(`
      INSERT INTO budget_limits (itinerary_id, total_limit, stay_limit, transport_limit, food_limit, activities_limit, other_limit, alert_threshold)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(itinerary_id) DO UPDATE SET
        total_limit = excluded.total_limit,
        stay_limit = excluded.stay_limit,
        transport_limit = excluded.transport_limit,
        food_limit = excluded.food_limit,
        activities_limit = excluded.activities_limit,
        other_limit = excluded.other_limit,
        alert_threshold = excluded.alert_threshold,
        updated_at = CURRENT_TIMESTAMP
    `).run(
      itineraryId,
      tot,
      parseFloat(stayLimit) || 0,
      parseFloat(transportLimit) || 0,
      parseFloat(foodLimit) || 0,
      parseFloat(activitiesLimit) || 0,
      parseFloat(otherLimit) || 0,
      parseFloat(alertThreshold) || 80.0
    );

    // Also sync itinerary table budget_limit
    db.prepare('UPDATE itineraries SET budget_limit = ? WHERE id = ?').run(tot, itineraryId);

    logSystemAction(auth.user.id, 'BUDGET_LIMIT_UPDATED', `Set budget limit to ₹${tot} for trip #${itineraryId}`);

    return res.json({
      success: true,
      message: 'Budget limits and threshold alerts updated successfully.'
    });
  }

  return null;
}

module.exports = { handleExpenseRoutes };
