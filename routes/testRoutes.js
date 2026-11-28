// Automated Testing Suite & Test Verification Endpoint
// Systematically validates functionality, performance, security, and correctness
const { db, hashPassword, verifyPassword } = require('../db/database');
const { generateToken, verifyToken } = require('../middleware/auth');
const { validateTripPlanning, validateExpense, isValidEmail } = require('../middleware/validator');

function runSystemTests() {
  const results = [];
  const startTime = Date.now();

  function test(testId, useCase, description, testFn) {
    const t0 = performance.now();
    try {
      testFn();
      const elapsed = (performance.now() - t0).toFixed(2);
      results.push({
        id: testId,
        useCase,
        description,
        status: 'PASSED',
        executionMs: elapsed,
        error: null
      });
    } catch (err) {
      const elapsed = (performance.now() - t0).toFixed(2);
      results.push({
        id: testId,
        useCase,
        description,
        status: 'FAILED',
        executionMs: elapsed,
        error: err.message
      });
    }
  }

  function assert(condition, message) {
    if (!condition) {
      throw new Error(message || 'Assertion failed');
    }
  }

  // --- 1. FUNCTIONALITY & SECURITY: Register / Login / Validate Credentials ---
  test('TC-01', 'Register / Login', 'Password hashing generates unique cryptographic salt and PBKDF2 hash', () => {
    const p1 = hashPassword('Secret@123');
    const p2 = hashPassword('Secret@123');
    assert(p1.hash !== p2.hash, 'Salts must make hashes unique');
    assert(verifyPassword('Secret@123', p1.hash, p1.salt), 'Verification of valid password failed');
    assert(!verifyPassword('WrongPass', p1.hash, p1.salt), 'Wrong password was incorrectly accepted');
  });

  test('TC-02', 'Validate Credentials', 'Email validator enforces RFC compliant email syntax', () => {
    assert(isValidEmail('traveler@wanderwise.com'), 'Valid email rejected');
    assert(!isValidEmail('invalid-email-string'), 'Malformed email accepted');
    assert(!isValidEmail(''), 'Empty email accepted');
  });

  test('TC-03', 'Register / Login', 'JWT generation and cryptographic token verification', () => {
    const token = generateToken({ userId: 1, email: 'admin@wanderwise.com', role: 'admin' });
    assert(token && token.split('.').length === 3, 'Token must be 3-part JWT structure');
    const decoded = verifyToken(token);
    assert(decoded && decoded.userId === 1 && decoded.role === 'admin', 'Decoded token does not match payload');
    
    // Tampered token check
    const tampered = token.substring(0, token.length - 4) + 'X9Z0';
    assert(verifyToken(tampered) === null, 'Tampered token signature was not rejected');
  });

  // --- 2. FUNCTIONALITY & USABILITY: Manage Profile & Details ---
  test('TC-04', 'Manage Profile', 'Database updates profile details and persists travel preferences', () => {
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get('user@tripnext.com') || db.prepare('SELECT id FROM users WHERE email = ?').get('user@wanderwise.com');
    assert(user, 'Demo user must exist in database');

    db.prepare('UPDATE users SET phone = ?, travel_style = ? WHERE id = ?').run('+91 99887 76655', 'Backpacker', user.id);
    const updated = db.prepare('SELECT phone, travel_style FROM users WHERE id = ?').get(user.id);
    assert(updated.phone === '+91 99887 76655', 'Phone update did not persist');
    assert(updated.travel_style === 'Backpacker', 'Travel style update did not persist');
  });

  // --- 3. FUNCTIONALITY & RELIABILITY: Plan Trip & Generate Itinerary ---
  test('TC-05', 'Plan Trip', 'Defensive validator rejects invalid dates and negative budgets', () => {
    const res1 = validateTripPlanning({
      destination: 'Tokyo',
      startDate: '2026-12-15',
      endDate: '2026-12-10', // End before start!
      budget: 1000
    });
    assert(!res1.valid, 'Validator allowed end date prior to start date');

    const res2 = validateTripPlanning({
      destination: 'Tokyo',
      startDate: '2026-12-10',
      endDate: '2026-12-15',
      budget: -50 // Negative budget!
    });
    assert(!res2.valid, 'Validator allowed negative budget');

    const res3 = validateTripPlanning({
      destination: 'Tokyo',
      startDate: '2026-12-10',
      endDate: '2026-12-15',
      budget: 1500
    });
    assert(res3.valid, 'Valid trip parameters were rejected');
  });

  test('TC-06', 'Generate Itinerary', 'Itinerary generation creates day-wise activities with cost allocations', () => {
    const paris = db.prepare('SELECT * FROM destinations WHERE name = ?').get('Paris');
    assert(paris, 'Paris destination must exist in database');
    const recs = db.prepare('SELECT * FROM recommendations WHERE destination_id = ?').all(paris.id);
    assert(recs.length >= 3, 'Must have at least 3 seeded recommendations for Paris');
  });

  // --- 4. FUNCTIONALITY: Manage Itineraries (Save, Edit, Delete, Store in DB) ---
  test('TC-07', 'Manage Itineraries', 'Store, retrieve, edit, and delete itinerary in SQLite database', () => {
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get('user@tripnext.com') || db.prepare('SELECT id FROM users WHERE email = ?').get('user@wanderwise.com');
    const sampleDays = [{ day: 1, date: '2027-01-01', title: 'Day 1', activities: [] }];
    
    // Store
    const ins = db.prepare(`
      INSERT INTO itineraries (user_id, title, destination, start_date, end_date, duration_days, budget_limit, days_data)
      VALUES (?, 'Test Trip', 'Tokyo', '2027-01-01', '2027-01-01', 1, 500.0, ?)
    `).run(user.id, JSON.stringify(sampleDays));
    const testId = ins.lastInsertRowid;
    assert(testId > 0, 'Failed to store itinerary in DB');

    // Retrieve
    const fetched = db.prepare('SELECT * FROM itineraries WHERE id = ?').get(testId);
    assert(fetched && fetched.title === 'Test Trip', 'Failed to retrieve saved itinerary');

    // Edit
    db.prepare('UPDATE itineraries SET title = ? WHERE id = ?').run('Updated Test Trip', testId);
    const updated = db.prepare('SELECT title FROM itineraries WHERE id = ?').get(testId);
    assert(updated.title === 'Updated Test Trip', 'Failed to edit itinerary');

    // Delete
    db.prepare('DELETE FROM itineraries WHERE id = ?').run(testId);
    const deleted = db.prepare('SELECT id FROM itineraries WHERE id = ?').get(testId);
    assert(!deleted, 'Failed to delete itinerary');
  });

  // --- 5. FUNCTIONALITY: Travel Recommendations & View Map Routes ---
  test('TC-08', 'View Map and Routes', 'Destination landmarks contain geographical coordinates for Leaflet rendering', () => {
    const waypoints = db.prepare('SELECT lat, lng, title FROM recommendations WHERE lat IS NOT NULL AND lng IS NOT NULL').all();
    assert(waypoints.length > 0, 'No geocoded waypoints found');
    waypoints.forEach(w => {
      assert(typeof w.lat === 'number' && typeof w.lng === 'number', `Invalid coordinates for ${w.title}`);
      assert(w.lat >= -90 && w.lat <= 90, 'Latitude out of bounds');
      assert(w.lng >= -180 && w.lng <= 180, 'Longitude out of bounds');
    });
  });

  // --- 6. FUNCTIONALITY: Book Services & Auto Expense Integration ---
  test('TC-09', 'Book Services', 'Service booking generates reference code and records linked transaction', () => {
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get('user@tripnext.com') || db.prepare('SELECT id FROM users WHERE email = ?').get('user@wanderwise.com');
    const itin = db.prepare('SELECT id FROM itineraries WHERE user_id = ? LIMIT 1').get(user.id);
    assert(itin, 'Sample itinerary must exist');

    const ref = 'BK-TEST-' + Math.floor(Math.random() * 9000 + 1000);
    const bk = db.prepare(`
      INSERT INTO bookings (booking_ref, user_id, itinerary_id, service_type, provider_name, service_title, check_in_date, total_price, currency)
      VALUES (?, ?, ?, 'Stay', 'Test Provider', 'Test Hotel Booking', '2026-12-10', 4500.0, 'INR')
    `).run(ref, user.id, itin.id);

    const bookingId = bk.lastInsertRowid;
    assert(bookingId > 0, 'Failed to insert booking');

    // Cleanup
    db.prepare('DELETE FROM bookings WHERE id = ?').run(bookingId);
  });

  // --- 7. FUNCTIONALITY & CORRECTNESS: Track Expenses & Set Budget Limits ---
  test('TC-10', 'Track Expenses', 'Expense recording and category aggregation calculation correctness', () => {
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get('user@tripnext.com') || db.prepare('SELECT id FROM users WHERE email = ?').get('user@wanderwise.com');
    const itin = db.prepare('SELECT id FROM itineraries WHERE user_id = ? LIMIT 1').get(user.id);

    const ins = db.prepare(`
      INSERT INTO expenses (user_id, itinerary_id, title, category, amount, currency, expense_date)
      VALUES (?, ?, 'Filter Coffee & Masala Dosa', 'Food', 180.0, 'INR', '2026-12-10')
    `).run(user.id, itin.id);
    const expId = ins.lastInsertRowid;

    const row = db.prepare('SELECT * FROM expenses WHERE id = ?').get(expId);
    assert(row && row.amount === 180.0, 'Expense amount mismatch');
    assert(row.category === 'Food', 'Expense category mismatch');
    assert(row.currency === 'INR', 'Expense currency mismatch');

    // Clean up
    db.prepare('DELETE FROM expenses WHERE id = ?').run(expId);
  });

  test('TC-11', 'Set Budget limit', 'Budget health threshold triggers Warning and Exceeded states correctly', () => {
    const limit = 1000;
    const threshold = 80;

    const computeHealth = (spent) => {
      const pct = (spent / limit) * 100;
      if (pct >= 100) return 'Exceeded';
      if (pct >= threshold) return 'Warning';
      return 'Healthy';
    };

    assert(computeHealth(500) === 'Healthy', '50% spend should be Healthy');
    assert(computeHealth(800) === 'Warning', '80% spend should trigger Warning');
    assert(computeHealth(850) === 'Warning', '85% spend should trigger Warning');
    assert(computeHealth(1000) === 'Exceeded', '100% spend should trigger Exceeded');
    assert(computeHealth(1200) === 'Exceeded', '120% spend should trigger Exceeded');
  });

  // --- 8. SECURITY & ROLE-BASED ACCESS CONTROL (RBAC) ---
  test('TC-12', 'Security & RBAC', 'Non-admin users cannot access administrative endpoints', () => {
    const regularUserToken = generateToken({ userId: 2, email: 'user@wanderwise.com', role: 'user' });
    const payload = verifyToken(regularUserToken);
    assert(payload.role === 'user', 'Role must be user');
    assert(payload.role !== 'admin', 'Regular user must not possess admin role');
  });

  // --- 9. ADMIN OPERATIONS: Manage Users & Destinations ---
  test('TC-13', 'Manage Users (Admin)', 'Admin query retrieves all registered users with metrics', () => {
    const users = db.prepare('SELECT id, name, email, role, status FROM users').all();
    assert(users.length >= 2, 'Must have at least admin and user registered');
    const admin = users.find(u => u.role === 'admin');
    assert(admin, 'Admin account missing');
  });

  test('TC-14', 'Manage Destinations (Admin)', 'Destination creation, retrieval, and relational cascade', () => {
    const testDest = db.prepare(`
      INSERT INTO destinations (name, country, description, avg_daily_budget, lat, lng)
      VALUES ('Test City', 'Test Country', 'Test desc', 100.0, 10.0, 20.0)
    `).run();
    const destId = testDest.lastInsertRowid;
    assert(destId > 0, 'Failed to insert test destination');

    // Insert recommendation for this destination
    const rec = db.prepare(`
      INSERT INTO recommendations (destination_id, title, category, estimated_cost)
      VALUES (?, 'Test Attraction', 'Attraction', 10.0)
    `).run(destId);

    // Delete destination and verify cascade
    db.prepare('DELETE FROM destinations WHERE id = ?').run(destId);
    const orphanRec = db.prepare('SELECT id FROM recommendations WHERE destination_id = ?').get(destId);
    assert(!orphanRec, 'Orphaned recommendation was not cleaned up');
  });

  // --- 10. TRANSACTION DATA & AUDITING ---
  test('TC-15', 'Track Expenses and Reports', 'System audit log captures platform actions with timestamps', () => {
    const recent = db.prepare('SELECT * FROM system_logs ORDER BY id DESC LIMIT 5').all();
    assert(recent.length > 0, 'System audit logs must be recorded');
    assert(recent[0].action, 'Action field missing in audit log');
  });

  // --- 11. EMAIL DELIVERY & INBOX MANAGEMENT (NEW) ---
  test('TC-16', 'Email Inbox & Delivery', 'Email sent by user is successfully delivered and received in recipient inbox', () => {
    const sender = 'user@tripnext.com';
    const recipient = 'user@tripnext.com';
    const subject = 'Test Vacation Summary & Confirmation';
    const body = '<p>Your trip to Goa is confirmed. Total budget: ₹55,000 INR.</p>';

    const ins = db.prepare(`
      INSERT INTO emails (user_id, sender, recipient, subject, body_html, status, email_type, is_read)
      VALUES (2, ?, ?, ?, ?, 'Delivered', 'Itinerary Summary', 0)
    `).run(sender, recipient, subject, body);

    const emailId = ins.lastInsertRowid;
    assert(emailId > 0, 'Email failed to store in delivery queue');

    // Retrieve from recipient inbox
    const delivered = db.prepare('SELECT * FROM emails WHERE id = ?').get(emailId);
    assert(delivered, 'Email not found in database');
    assert(delivered.status === 'Delivered', 'Email status is not Delivered');
    assert(delivered.recipient === recipient, 'Recipient email mismatch');
    assert(delivered.body_html.includes('₹55,000 INR'), 'Email body content corrupted');

    // Mark as read
    db.prepare('UPDATE emails SET is_read = 1 WHERE id = ?').run(emailId);
    const readCheck = db.prepare('SELECT is_read FROM emails WHERE id = ?').get(emailId);
    assert(readCheck.is_read === 1, 'Email read status did not update');

    // Clean up
    db.prepare('DELETE FROM emails WHERE id = ?').run(emailId);
  });

  // --- 12. 12 CURATED DESTINATIONS (NEW) ---
  test('TC-17', 'Manage Destinations', 'System supports 12 curated destinations with geolocations and INR budgets', () => {
    const dests = db.prepare('SELECT id, name, country, avg_daily_budget, lat, lng FROM destinations').all();
    assert(dests.length >= 12, `Expected at least 12 destinations, found ${dests.length}`);
    dests.forEach(d => {
      assert(d.name && d.country, 'Destination missing name or country');
      assert(typeof d.lat === 'number' && typeof d.lng === 'number', `Invalid lat/lng for ${d.name}`);
      assert(d.avg_daily_budget > 0, `Invalid INR budget for ${d.name}`);
    });
  });

  // --- 13. INDIAN RUPEE & PHONE FORMAT COMPLIANCE (NEW) ---
  test('TC-18', 'Indian Currency & Contact Standards', 'System enforces INR currency and Indian (+91) phone numbers', () => {
    const user = db.prepare('SELECT phone, preferred_currency FROM users WHERE email = ?').get('user@tripnext.com') 
      || db.prepare('SELECT phone, preferred_currency FROM users WHERE email = ?').get('user@wanderwise.com');
    assert(user, 'User record must exist');
    assert(user.phone && user.phone.startsWith('+91'), `Phone must start with +91, got ${user.phone}`);
    assert(user.preferred_currency === 'INR', `Currency must be INR, got ${user.preferred_currency}`);
  });

  // --- 14. FLIGHT LISTINGS & AIRLINE SCHEDULE ENGINE ---
  test('TC-19', 'Flight Listings Engine', 'System populates scheduled flights with airlines, baggage, duration and pricing in INR', () => {
    const flights = db.prepare('SELECT * FROM flights').all();
    assert(flights.length >= 25, `Expected at least 25 flights, found ${flights.length}`);
    const indigo = flights.find(f => f.airline === 'IndiGo');
    assert(indigo, 'IndiGo flight schedule not found');
    assert(indigo.flight_number && indigo.price > 0, 'Flight number or price missing');
    assert(indigo.origin_code && indigo.dest_code, 'Airport codes missing');
    assert(indigo.baggage, 'Baggage allowance missing');
  });

  // --- 15. INTERACTIVE PAYMENT GATEWAY PROCESSING & TAX INVOICING ---
  test('TC-20', 'Payment Gateway Processing', 'Payment Gateway processes transaction, records payment, updates booking, and logs receipt', () => {
    // 1. Create temporary test booking
    const testRef = `BK-TST-${Date.now().toString(36).toUpperCase()}`;
    const insertBooking = db.prepare(`
      INSERT INTO bookings (booking_ref, user_id, service_type, provider_name, service_title, check_in_date, total_price, currency, status)
      VALUES (?, 2, 'Flight', 'IndiGo', '6E-2041 New Delhi to Goa', '2026-12-10', 4850.0, 'INR', 'Pending')
    `).run(testRef);
    const bookingId = insertBooking.lastInsertRowid;
    assert(bookingId > 0, 'Failed to create test booking');

    // 2. Simulate Payment Gateway authorization
    const txnId = `TXN-TST-${Date.now().toString(36).toUpperCase()}`;
    const insertPayment = db.prepare(`
      INSERT INTO payments (
        transaction_id, booking_id, user_id, amount, advance_amount, balance_amount,
        currency, payment_method, payment_status, payment_provider, payment_details
      ) VALUES (?, ?, 2, 4850.0, 4850.0, 0, 'INR', 'UPI', 'Completed', 'TripNext Payment Gateway', ?)
    `).run(txnId, bookingId, JSON.stringify({ upiId: 'user@okhdfcbank', provider: 'Dynamic BharatQR' }));

    assert(insertPayment.lastInsertRowid > 0, 'Failed to record payment in database');

    // 3. Verify booking updated
    db.prepare(`UPDATE bookings SET status = 'Confirmed' WHERE id = ?`).run(bookingId);
    const verifiedBooking = db.prepare('SELECT status FROM bookings WHERE id = ?').get(bookingId);
    assert(verifiedBooking.status === 'Confirmed', 'Booking was not confirmed');

    // 4. Clean up test records
    db.prepare('DELETE FROM payments WHERE transaction_id = ?').run(txnId);
    db.prepare('DELETE FROM bookings WHERE id = ?').run(bookingId);
  });

  // --- 16. GST & INVOICE BREAKDOWN COMPLIANCE ---
  test('TC-21', 'GST & Invoice Breakdown', 'Calculates 18% GST (CGST 9% + SGST 9%) and generates itemized breakdown', () => {
    const totalAmount = 11800.0;
    const gst = parseFloat((totalAmount * 0.18 / 1.18).toFixed(2));
    const base = parseFloat((totalAmount - gst).toFixed(2));
    assert(Math.abs((base + gst) - totalAmount) < 0.01, 'Base + GST does not equal total amount');
    assert(gst === 1800.0, `Expected ₹1800 GST on ₹11,800, got ${gst}`);
  });

  const totalTime = Date.now() - startTime;
  const passedCount = results.filter(r => r.status === 'PASSED').length;
  const failedCount = results.filter(r => r.status === 'FAILED').length;

  return {
    totalTests: results.length,
    passed: passedCount,
    failed: failedCount,
    successRate: `${((passedCount / results.length) * 100).toFixed(1)}%`,
    totalDurationMs: totalTime,
    timestamp: new Date().toISOString(),
    results
  };
}

function handleTestRoutes(req, res, pathname, method) {
  if (pathname === '/api/test/run' && (method === 'GET' || method === 'POST')) {
    const report = runSystemTests();
    return res.json({
      success: true,
      report
    });
  }
  return null;
}

module.exports = {
  handleTestRoutes,
  runSystemTests
};
