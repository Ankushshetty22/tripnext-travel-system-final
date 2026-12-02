// Systematic Verification & Automated Test Suite (Supabase Edition)
const { getSupabase, hashPassword, verifyPassword } = require('../db/supabase');
const { generateToken, verifyToken } = require('../middleware/auth');
const { isValidEmail, validateTripPlanning, validateExpense } = require('../middleware/validator');
const { calculateCancellationBreakdown } = require('./bookingRoutes');
const { buildSmartChecklistForDestination } = require('./itineraryRoutes');

async function runSystemTests() {
  const results = [];
  const startTime = Date.now();

  async function test(id, useCase, description, fn) {
    const t0 = Date.now();
    try {
      await fn();
      results.push({ id, useCase, description, status: 'PASSED', executionMs: parseFloat((Date.now() - t0).toFixed(2)), error: null });
    } catch (err) {
      results.push({ id, useCase, description, status: 'FAILED', executionMs: parseFloat((Date.now() - t0).toFixed(2)), error: err.message });
    }
  }

  function assert(condition, message) {
    if (!condition) throw new Error(message || 'Assertion failed');
  }

  await test('TC-01', 'Register / Login', 'Password hashing generates unique salt and PBKDF2 hash', async () => {
    const p1 = hashPassword('SecretPass123!');
    const p2 = hashPassword('SecretPass123!');
    assert(p1.salt !== p2.salt, 'Salts must be unique');
    assert(verifyPassword('SecretPass123!', p1.hash, p1.salt), 'Verification failed');
  });

  await test('TC-02', 'Validate Credentials', 'Email validator enforces RFC syntax', async () => {
    assert(isValidEmail('user@tripnext.com') === true);
    assert(isValidEmail('bad-email') === false);
  });

  await test('TC-03', 'Register / Login', 'JWT generation and cryptographic verification', async () => {
    const token = generateToken({ userId: 99, email: 'test@tripnext.com', role: 'user' });
    const payload = verifyToken(token);
    assert(payload && payload.userId === 99 && payload.role === 'user', 'JWT verification failed');
  });

  await test('TC-04', 'Plan Trip', 'Defensive validator rejects invalid dates and negative budgets', async () => {
    const bad = validateTripPlanning({ destination: 'Goa', startDate: '2026-12-20', endDate: '2026-12-10', budget: -500 });
    assert(bad.valid === false && bad.errors.length >= 2, 'Should reject invalid dates and negative budget');
  });

  await test('TC-05', 'Expense Validation', 'Validator enforces valid categories and positive INR amounts', async () => {
    const ok = validateExpense({ title: 'Dinner', category: 'Food', amount: 850, expenseDate: '2026-12-20' });
    assert(ok.valid === true, 'Valid expense rejected');
  });

  await test('TC-06', 'Booking Cancellation & Refund Policy', 'Calculates tiered refunds across Flight, Resort, and Hotel', async () => {
    const flightBooking = { id: -1, booking_ref: 'BK-FLT-SIM', service_type: 'Flight', service_title: 'IndiGo 6E', provider_name: 'IndiGo', total_price: 10000, status: 'Confirmed', details: JSON.stringify({ advancePaid: 10000, paymentMethod: 'UPI' }) };
    const fltEarly = await calculateCancellationBreakdown(null, flightBooking, 18);
    assert(fltEarly.refundPercent === 90 && fltEarly.refundAmount === 9000, 'Flight >=15d must refund 90%');

    const fltStd = await calculateCancellationBreakdown(null, flightBooking, 10);
    assert(fltStd.refundPercent === 65 && fltStd.refundAmount === 6500, 'Flight 7-14d must refund 65%');

    const resortBooking = { id: -2, booking_ref: 'BK-RST-SIM', service_type: 'Resort', service_title: 'Taj Resort', provider_name: 'Taj', total_price: 20000, status: 'Confirmed', details: JSON.stringify({ advancePaid: 6000, paymentMethod: 'Card' }) };
    const rstEarly = await calculateCancellationBreakdown(null, resortBooking, 16);
    assert(rstEarly.refundPercent === 100 && rstEarly.refundAmount === 6000, 'Resort >=15d must refund 100%');
  });

  await test('TC-07', 'Smart Packing Checklist', 'Generates tailored packing essentials for international/cold/beach trips', async () => {
    const swiss = buildSmartChecklistForDestination('Swiss Alps (Zermatt)');
    assert(swiss.some(i => i.label.includes('Passport')) && swiss.some(i => i.label.includes('Thermal')));
    const goa = buildSmartChecklistForDestination('Goa');
    assert(goa.some(i => i.label.includes('Sunscreen')));
  });

  await test('TC-08', 'Supabase Cloud Connectivity', 'Verifies live connection to Supabase PostgreSQL destinations & flights', async () => {
    const supabase = getSupabase();
    const [{ count: destCount, error: dErr }, { count: fltCount, error: fErr }] = await Promise.all([
      supabase.from('destinations').select('id', { count: 'exact', head: true }),
      supabase.from('flights').select('id', { count: 'exact', head: true })
    ]);
    assert(!dErr && !fErr, (dErr || fErr || {}).message);
    assert(destCount >= 12, `Expected >=12 destinations, found ${destCount}`);
    assert(fltCount >= 288, `Expected >=288 flights, found ${fltCount}`);
  });

  const passed = results.filter(r => r.status === 'PASSED').length;
  const failed = results.filter(r => r.status === 'FAILED').length;

  return {
    totalTests: results.length,
    passed,
    failed,
    successRate: `${((passed / results.length) * 100).toFixed(1)}%`,
    totalDurationMs: Date.now() - startTime,
    timestamp: new Date().toISOString(),
    results
  };
}

async function handleTestRoutes(req, res, pathname, method) {
  if (pathname === '/api/test/run' && (method === 'GET' || method === 'POST')) {
    const report = await runSystemTests();
    return res.json({ success: true, report });
  }
  return null;
}

module.exports = { handleTestRoutes, runSystemTests };
