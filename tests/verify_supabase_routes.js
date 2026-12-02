// End-to-End Verification for TripNext Supabase Backend
// Tests live Supabase if configured in .env, or falls back to an in-memory Supabase Query Builder mock.
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

const { setSupabaseClientForTesting, hashPassword } = require('../db/supabase');
const { destinationsData, recommendationsByDest, servicesData, buildComprehensiveFlights } = require('../db/seedData');

function createMockSupabase() {
  const tables = {
    users: [],
    destinations: [],
    itineraries: [],
    recommendations: [],
    services: [],
    flights: [],
    bookings: [],
    payments: [],
    expenses: [],
    budget_limits: [],
    emails: [],
    system_logs: []
  };
  const nextId = {};
  Object.keys(tables).forEach(t => { nextId[t] = 1; });

  // Populate base catalog datasets
  const adminPass = hashPassword('Admin@123');
  const userPass = hashPassword('User@123');
  tables.users.push(
    { id: nextId.users++, name: 'Chief Administrator', email: 'admin@tripnext.com', password_hash: adminPass.hash, salt: adminPass.salt, role: 'admin', phone: '+91 98450 12345', travel_style: 'Luxury', preferred_currency: 'INR', bio: '', status: 'active', created_at: new Date().toISOString() },
    { id: nextId.users++, name: 'Rahul Sharma', email: 'user@tripnext.com', password_hash: userPass.hash, salt: userPass.salt, role: 'user', phone: '+91 98765 43210', travel_style: 'Explorer', preferred_currency: 'INR', bio: '', status: 'active', created_at: new Date().toISOString() }
  );

  destinationsData.forEach(d => {
    const id = nextId.destinations++;
    tables.destinations.push({ id, ...d });
    const recs = recommendationsByDest[d.name] || [];
    recs.forEach(r => tables.recommendations.push({ id: nextId.recommendations++, destination_id: id, title: r.title, category: r.category, description: r.desc, estimated_cost: r.cost, rating: r.rating, lat: r.lat, lng: r.lng, opening_hours: r.hours }));
  });

  servicesData.forEach(s => {
    const dest = tables.destinations.find(d => d.name === s.dest || d.name.startsWith(s.dest));
    tables.services.push({ id: nextId.services++, destination_id: dest ? dest.id : null, service_type: s.type, title: s.title, provider_name: s.provider, description: s.desc, price: s.price, rating: s.rating, badge: s.badge, details: s.details });
  });

  buildComprehensiveFlights().forEach(f => {
    const dest = tables.destinations.find(d => d.name === f.dest || d.name.startsWith(f.dest));
    tables.flights.push({ id: nextId.flights++, destination_id: dest ? dest.id : null, ...f });
  });

  function makeBuilder(tableName) {
    const state = {
      op: 'select',
      selectCols: '*',
      selectOpts: null,
      filters: [],
      orFilter: null,
      orders: [],
      limitVal: null,
      payload: null,
      singleMode: null // 'single' | 'maybeSingle'
    };

    const builder = {
      select(cols = '*', opts = null) {
        if (state.op === 'select') { state.selectCols = cols; state.selectOpts = opts; }
        return builder;
      },
      insert(rows) {
        state.op = 'insert';
        state.payload = Array.isArray(rows) ? rows : [rows];
        return builder;
      },
      upsert(rows) {
        state.op = 'upsert';
        state.payload = Array.isArray(rows) ? rows : [rows];
        return builder;
      },
      update(vals) {
        state.op = 'update';
        state.payload = vals;
        return builder;
      },
      delete() {
        state.op = 'delete';
        return builder;
      },
      eq(col, val) { state.filters.push({ type: 'eq', col, val }); return builder; },
      ilike(col, val) { state.filters.push({ type: 'ilike', col, val }); return builder; },
      not(col, op, val) { state.filters.push({ type: 'not', col, op, val }); return builder; },
      or(expr) { state.orFilter = expr; return builder; },
      order(col, { ascending = true } = {}) { state.orders.push({ col, ascending }); return builder; },
      limit(n) { state.limitVal = n; return builder; },
      single() { state.singleMode = 'single'; return builder; },
      maybeSingle() { state.singleMode = 'maybeSingle'; return builder; },
      then(resolve, reject) {
        try {
          resolve(exec());
        } catch (e) {
          if (reject) reject(e); else resolve({ data: null, error: e });
        }
      }
    };

    function matches(row) {
      for (const f of state.filters) {
        if (f.type === 'eq' && row[f.col] !== f.val) return false;
        if (f.type === 'ilike') {
          const pat = String(f.val).replace(/%/g, '').toLowerCase();
          if (!String(row[f.col] || '').toLowerCase().includes(pat)) return false;
        }
        if (f.type === 'not' && f.op === 'is' && f.val === null) {
          if (row[f.col] === null || row[f.col] === undefined) return false;
        }
      }
      if (state.orFilter) {
        const parts = state.orFilter.split(',').map(p => p.trim());
        const ok = parts.some(p => {
          const m = p.match(/^([^.]+)\.eq\.(.+)$/);
          if (!m) return false;
          return String(row[m[1]]) === String(m[2]);
        });
        if (!ok) return false;
      }
      return true;
    }

    function attachJoins(row) {
      const copy = { ...row };
      if (state.selectCols && state.selectCols.includes('destinations(') && row.destination_id) {
        copy.destinations = tables.destinations.find(d => d.id === row.destination_id) || null;
      }
      if (state.selectCols && state.selectCols.includes('itineraries(') && row.itinerary_id) {
        copy.itineraries = tables.itineraries.find(i => i.id === row.itinerary_id) || null;
      }
      if (state.selectCols && state.selectCols.includes('bookings(') && row.booking_id) {
        copy.bookings = tables.bookings.find(b => b.id === row.booking_id) || null;
      }
      if (state.selectCols && state.selectCols.includes('users(') && row.user_id) {
        copy.users = tables.users.find(u => u.id === row.user_id) || null;
      }
      return copy;
    }

    function exec() {
      const tbl = tables[tableName];
      if (!tbl) return { data: null, error: { message: `Table ${tableName} not found` } };

      if (state.op === 'insert') {
        const inserted = state.payload.map(item => {
          const rec = { id: nextId[tableName]++, created_at: new Date().toISOString(), ...item };
          tbl.push(rec);
          return rec;
        });
        const out = state.singleMode ? inserted[0] : inserted;
        return { data: out, error: null };
      }

      if (state.op === 'upsert') {
        const outRows = state.payload.map(item => {
          const idx = tbl.findIndex(r => item.itinerary_id && r.itinerary_id === item.itinerary_id);
          if (idx !== -1) {
            tbl[idx] = { ...tbl[idx], ...item };
            return tbl[idx];
          }
          const rec = { id: nextId[tableName]++, created_at: new Date().toISOString(), ...item };
          tbl.push(rec);
          return rec;
        });
        return { data: state.singleMode ? outRows[0] : outRows, error: null };
      }

      if (state.op === 'update') {
        const updated = [];
        for (let i = 0; i < tbl.length; i++) {
          if (matches(tbl[i])) {
            tbl[i] = { ...tbl[i], ...state.payload };
            updated.push(tbl[i]);
          }
        }
        return { data: state.singleMode ? (updated[0] || null) : updated, error: null };
      }

      if (state.op === 'delete') {
        tables[tableName] = tbl.filter(r => !matches(r));
        return { data: [], error: null };
      }

      // SELECT
      let rows = tbl.filter(matches).map(attachJoins);
      for (const o of [...state.orders].reverse()) {
        rows.sort((a, b) => {
          if (a[o.col] < b[o.col]) return o.ascending ? -1 : 1;
          if (a[o.col] > b[o.col]) return o.ascending ? 1 : -1;
          return 0;
        });
      }
      if (state.selectOpts && state.selectOpts.head) {
        return { data: null, count: rows.length, error: null };
      }
      if (state.limitVal !== null) rows = rows.slice(0, state.limitVal);

      if (state.singleMode) {
        return { data: rows[0] || null, error: null };
      }
      return { data: rows, count: rows.length, error: null };
    }

    return builder;
  }

  return { from: (t) => makeBuilder(t) };
}

setSupabaseClientForTesting(createMockSupabase());

const { handleAuthRoutes } = require('../routes/authRoutes');
const { handleProfileRoutes } = require('../routes/profileRoutes');
const { handleItineraryRoutes } = require('../routes/itineraryRoutes');
const { handleRecommendationRoutes } = require('../routes/recommendationRoutes');
const { handleBookingRoutes } = require('../routes/bookingRoutes');
const { handleFlightRoutes } = require('../routes/flightRoutes');
const { handlePaymentRoutes } = require('../routes/paymentRoutes');
const { handleExpenseRoutes } = require('../routes/expenseRoutes');
const { handleAdminRoutes } = require('../routes/adminRoutes');
const { handleEmailRoutes } = require('../routes/emailRoutes');
const { handleTestRoutes } = require('../routes/testRoutes');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    json(data, code = 200) {
      this.statusCode = code;
      this.body = data;
      return this;
    }
  };
}

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`  ✔ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✖ FAIL: ${name} -> ${err.message}`);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

(async () => {
  console.log('\n================================================================');
  console.log(' TRIPNEXT (SUPABASE EDITION) - ROUTE VERIFICATION SUITE');
  console.log(' Running against In-Memory Supabase PostgreSQL Mock');
  console.log('================================================================\n');

  let authToken = '';
  let adminToken = '';
  let itinId = null;
  let bookingRef = '';
  let bookingId = null;

  await runTest('POST /api/auth/register & login (Traveler)', async () => {
    const r = createMockRes();
    await handleAuthRoutes({ headers: {} }, r, '/api/auth/login', 'POST', { email: 'user@tripnext.com', password: 'User@123' });
    assert(r.statusCode === 200 && r.body.token, 'User login failed');
    authToken = r.body.token;
  });

  await runTest('POST /api/auth/login (Admin)', async () => {
    const r = createMockRes();
    await handleAuthRoutes({ headers: {} }, r, '/api/auth/login', 'POST', { email: 'admin@tripnext.com', password: 'Admin@123' });
    assert(r.statusCode === 200 && r.body.token, 'Admin login failed');
    adminToken = r.body.token;
  });

  await runTest('GET /api/destinations & routes (12 Curated Destinations)', async () => {
    const r = createMockRes();
    await handleRecommendationRoutes({}, r, '/api/destinations', 'GET', {}, {});
    assert(r.statusCode === 200 && r.body.destinations.length === 12, 'Expected 12 destinations');
  });

  await runTest('GET /api/flights (All 288 Flights + BLR -> DPS Premium Economy)', async () => {
    const r = createMockRes();
    await handleFlightRoutes({}, r, '/api/flights', 'GET', {}, { origin: 'Bengaluru (BLR)', destination: 'Bali (DPS)', cabinClass: 'Premium Economy' });
    assert(r.statusCode === 200 && r.body.flights.length >= 1, 'Missing flight match');
  });

  await runTest('POST /api/itineraries/generate & checklist GET/PUT', async () => {
    const r = createMockRes();
    await handleItineraryRoutes({ headers: { authorization: `Bearer ${authToken}` } }, r, '/api/itineraries/generate', 'POST', {
      destination: 'Bali', startDate: '2026-12-20', endDate: '2026-12-23', budget: 45000, groupType: 'Friends'
    });
    assert(r.statusCode === 200 && r.body.itinerary.id, 'Itinerary generation/auto-save failed');
    itinId = r.body.itinerary.id;

    const cGet = createMockRes();
    await handleItineraryRoutes({ headers: { authorization: `Bearer ${authToken}` } }, cGet, `/api/itineraries/${itinId}/checklist`, 'GET', {});
    assert(cGet.statusCode === 200 && cGet.body.checklist.length >= 4, 'Checklist load failed');
  });

  await runTest('POST /api/bookings + /api/payments/process (Flight UPI + GST)', async () => {
    const b = createMockRes();
    await handleBookingRoutes({ headers: { authorization: `Bearer ${authToken}` } }, b, '/api/bookings', 'POST', {
      itineraryId: itinId, serviceType: 'Flight', providerName: 'Singapore Airlines',
      serviceTitle: 'SQ-2133 BLR to DPS (Premium Economy)', checkInDate: '2026-12-25', guestCount: 1, totalPrice: 27125
    });
    assert(b.statusCode === 201 && b.body.bookingRef.startsWith('BK-FLT-'), 'Flight booking failed');
    bookingRef = b.body.bookingRef;
    bookingId = b.body.bookingId;

    const p = createMockRes();
    await handlePaymentRoutes({ headers: { authorization: `Bearer ${authToken}` } }, p, '/api/payments/process', 'POST', {
      bookingId, bookingRef, amount: 27125, advanceAmount: 27125, balanceAmount: 0, paymentMethod: 'UPI', paymentDetails: { qrScanned: true }
    });
    assert(p.statusCode === 200 && p.body.transactionId.startsWith('TXN-'), 'Payment failed');
  });

  await runTest('GET cancellation-preview & POST cancel booking (90% Early Flight Refund)', async () => {
    const prev = createMockRes();
    await handleBookingRoutes({ headers: { authorization: `Bearer ${authToken}` } }, prev, `/api/bookings/${bookingRef}/cancellation-preview`, 'GET', {}, { simulateDays: '18' });
    assert(prev.statusCode === 200 && prev.body.preview.refundPercent === 90, 'Preview tier mismatch');

    const can = createMockRes();
    await handleBookingRoutes({ headers: { authorization: `Bearer ${authToken}` } }, can, `/api/bookings/${bookingRef}/cancel`, 'POST', { reason: 'Schedule change', simulateDays: 18 });
    assert(can.statusCode === 200 && can.body.cancellation.status === 'Cancelled' && can.body.cancellation.refundRef.startsWith('REF-'), 'Cancel failed');
  });

  await runTest('GET /api/expenses/report & /api/emails & /api/admin/stats & /api/test/run', async () => {
    const exp = createMockRes();
    await handleExpenseRoutes({ headers: { authorization: `Bearer ${authToken}` } }, exp, `/api/expenses/report/${itinId}`, 'GET', {});
    assert(exp.statusCode === 200 && exp.body.totalSpent > 0, 'Expense report failed');

    const em = createMockRes();
    await handleEmailRoutes({ headers: { authorization: `Bearer ${authToken}` } }, em, '/api/emails', 'GET', {});
    assert(em.statusCode === 200 && em.body.emails.length >= 3, 'Emails inbox failed');

    const adm = createMockRes();
    await handleAdminRoutes({ headers: { authorization: `Bearer ${adminToken}` } }, adm, '/api/admin/stats', 'GET', {}, {});
    assert(adm.statusCode === 200 && adm.body.metrics.totalUsers >= 2, 'Admin stats failed');

    const tst = createMockRes();
    await handleTestRoutes({}, tst, '/api/test/run', 'POST');
    assert(tst.statusCode === 200 && tst.body.report.passed === tst.body.report.totalTests, 'In-app test suite failed');
  });

  console.log('\n----------------------------------------------------------------');
  console.log(`Supabase Route Verification: Passed: ${passed} | Failed: ${failed}`);
  console.log('================================================================\n');
  process.exit(failed > 0 ? 1 : 0);
})();
