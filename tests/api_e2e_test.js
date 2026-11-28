// End-to-End API Routes Integration Test
// Directly tests all route handlers with mock HTTP request & response objects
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
    headers: {},
    body: null,
    writeHead(code, headers) {
      this.statusCode = code;
      this.headers = headers;
    },
    json(data, code = 200) {
      this.statusCode = code;
      this.body = data;
    },
    end(data) {
      this.body = data;
    }
  };
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) {
    failed++;
    console.error(`  \x1b[31m✖ FAIL:\x1b[0m ${message}`);
    throw new Error(message);
  }
}

function runTest(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  \x1b[32m✔ PASS:\x1b[0m ${name}`);
  } catch (err) {
    // failure already counted
  }
}

console.log('\n================================================================');
console.log(' TRIPNEXT - END-TO-END API ROUTE VERIFICATION');
console.log('================================================================\n');

let authToken = '';
let testItinId = null;

// 1. Auth Login (User)
runTest('POST /api/auth/login - Regular User Authentication', () => {
  const res = createMockRes();
  handleAuthRoutes({ headers: {} }, res, '/api/auth/login', 'POST', {
    email: 'user@tripnext.com',
    password: 'User@123'
  });
  assert(res.statusCode === 200, `Expected 200 but got ${res.statusCode}`);
  assert(res.body && res.body.token, 'Token not returned in login');
  assert(res.body.user.email === 'user@tripnext.com', 'User email mismatch');
  authToken = res.body.token;
});

// 2. Validate Credentials with Wrong Password
runTest('POST /api/auth/login - Rejection of Invalid Credentials', () => {
  const res = createMockRes();
  handleAuthRoutes({ headers: {} }, res, '/api/auth/login', 'POST', {
    email: 'user@wanderwise.com',
    password: 'WrongPassword999!'
  });
  assert(res.statusCode === 401, `Expected 401 but got ${res.statusCode}`);
});

// 3. Auth Me
runTest('GET /api/auth/me - Session Validation via Bearer Token', () => {
  const res = createMockRes();
  handleAuthRoutes({ headers: { authorization: `Bearer ${authToken}` } }, res, '/api/auth/me', 'GET', {});
  assert(res.statusCode === 200, `Expected 200 but got ${res.statusCode}`);
  assert(res.body.user.name === 'Rahul Sharma', 'User profile mismatch');
});

// 4. Destinations List (12 Destinations)
runTest('GET /api/destinations - Retrieve 12 Curated Destinations', () => {
  const res = createMockRes();
  handleRecommendationRoutes({ headers: {} }, res, '/api/destinations', 'GET', {}, {});
  assert(res.statusCode === 200, 'Status must be 200');
  assert(Array.isArray(res.body.destinations) && res.body.destinations.length >= 12, `Must return at least 12 destinations, got ${res.body.destinations ? res.body.destinations.length : 0}`);
});

// 5. Map and Routes for Paris
runTest('GET /api/recommendations/routes/Paris - Waypoints & Polyline Coordinates', () => {
  const res = createMockRes();
  handleRecommendationRoutes({ headers: {} }, res, '/api/recommendations/routes/Paris', 'GET', {}, {});
  assert(res.statusCode === 200, 'Status must be 200');
  assert(res.body.destination && res.body.destination.name === 'Paris', 'Destination name mismatch');
  assert(Array.isArray(res.body.waypoints) && res.body.waypoints.length > 0, 'Must have geocoded waypoints');
});

// 6. Generate Smart Itinerary
runTest('POST /api/itineraries/generate - Algorithmic Day-Wise Planner', () => {
  const res = createMockRes();
  handleItineraryRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    '/api/itineraries/generate',
    'POST',
    {
      destination: 'Tokyo',
      startDate: '2026-12-15',
      endDate: '2026-12-18',
      budget: 1200,
      groupType: 'Solo',
      preferences: ['Culture', 'Gastronomy']
    },
    {}
  );
  assert(res.statusCode === 200, 'Status must be 200');
  assert(res.body.itinerary && res.body.itinerary.duration === 4, 'Trip duration calculation error');
  assert(res.body.itinerary.days.length === 4, 'Must generate exactly 4 day schedules');
});

// 7. Store Itinerary in Database
runTest('POST /api/itineraries - Store Itinerary in SQLite DB', () => {
  const res = createMockRes();
  handleItineraryRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    '/api/itineraries',
    'POST',
    {
      title: 'Winter In Tokyo',
      destination: 'Tokyo',
      startDate: '2026-12-15',
      endDate: '2026-12-18',
      budgetLimit: 1200,
      daysData: [
        { day: 1, date: '2026-12-15', title: 'Arrival Day', activities: [] }
      ]
    },
    {}
  );
  assert(res.statusCode === 201, 'Status must be 201');
  assert(res.body.itineraryId > 0, 'Itinerary ID not returned');
  testItinId = res.body.itineraryId;
});

// 8. View Itinerary Day-Wise
runTest('GET /api/itineraries/:id - Retrieve Day-Wise Itinerary', () => {
  const res = createMockRes();
  handleItineraryRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    `/api/itineraries/${testItinId}`,
    'GET',
    {},
    {}
  );
  assert(res.statusCode === 200, 'Status must be 200');
  assert(res.body.itinerary.title === 'Winter In Tokyo', 'Title mismatch');
});

// 9. Book Services
let testBookingRef = '';
runTest('POST /api/bookings - Book Stay & Auto-Sync Expense', () => {
  const res = createMockRes();
  handleBookingRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    '/api/bookings',
    'POST',
    {
      itineraryId: testItinId,
      serviceType: 'Stay',
      providerName: 'Tokyo Shinjuku Hotel',
      serviceTitle: 'Hotel Gracery Shinjuku',
      checkInDate: '2026-12-15',
      guestCount: 1,
      totalPrice: 175.0,
      currency: 'INR'
    },
    {}
  );
  assert(res.statusCode === 201, 'Status must be 201');
  assert(res.body.bookingRef && res.body.bookingRef.startsWith('BK-STA-'), 'Booking ref prefix incorrect');
  testBookingRef = res.body.bookingRef;
});

// 10. View Expense Report
runTest('GET /api/expenses/report/:id - View Expense Report & Budget Limits', () => {
  const res = createMockRes();
  handleExpenseRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    `/api/expenses/report/${testItinId}`,
    'GET',
    {},
    {}
  );
  assert(res.statusCode === 200, 'Status must be 200');
  assert(res.body.totalSpent >= 175.0, 'Auto-logged booking expense missing from total');
  assert(res.body.budgetHealth === 'Healthy', 'Budget health calculation error');
});

// 11. Set Budget Limit
runTest('PUT /api/expenses/budget/:id - Set Budget Limit & Threshold', () => {
  const res = createMockRes();
  handleExpenseRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    `/api/expenses/budget/${testItinId}`,
    'PUT',
    {
      totalLimit: 1500,
      alertThreshold: 75,
      stayLimit: 600,
      transportLimit: 300,
      foodLimit: 300,
      activitiesLimit: 200
    },
    {}
  );
  assert(res.statusCode === 200, 'Status must be 200');
});

// 12. Security & RBAC: Regular user blocked from Admin
runTest('GET /api/admin/users - Access Denied for Regular User', () => {
  const res = createMockRes();
  handleAdminRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    '/api/admin/users',
    'GET',
    {},
    {}
  );
  assert(res.statusCode === 403, `Expected 403 Forbidden but got ${res.statusCode}`);
});

// 13. Admin Login & Access
runTest('GET /api/admin/stats - Admin Financial & Platform Analytics', () => {
  // Login as admin
  const loginRes = createMockRes();
  handleAuthRoutes({ headers: {} }, loginRes, '/api/auth/login', 'POST', {
    email: 'admin@tripnext.com',
    password: 'Admin@123'
  });
  const adminToken = loginRes.body.token;

  const res = createMockRes();
  handleAdminRoutes(
    { headers: { authorization: `Bearer ${adminToken}` } },
    res,
    '/api/admin/stats',
    'GET',
    {},
    {}
  );
  assert(res.statusCode === 200, 'Status must be 200');
  assert(res.body.metrics.totalUsers >= 2, 'Users count error');
  assert(res.body.metrics.totalTrips >= 1, 'Trips count error');
});

// 14. Email Send & Real-Time Inbox Delivery
let testEmailId = null;
runTest('POST /api/emails/send - Dispatch Email and Deliver to Recipient Inbox', () => {
  const res = createMockRes();
  handleEmailRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    '/api/emails/send',
    'POST',
    {
      recipient: 'user@tripnext.com',
      subject: 'TripNext Booking & Travel Confirmation',
      bodyHtml: '<p>Your trip to Manali & Ladakh has been successfully organized. Budget: ₹45,000 INR.</p>',
      emailType: 'Travel Message'
    },
    {}
  );
  assert(res.statusCode === 201, `Expected 201 but got ${res.statusCode}`);
  assert(res.body.deliveryStatus === 'Delivered', 'Email status must be Delivered');
  assert(res.body.emailId > 0, 'Email ID missing from delivery response');
  testEmailId = res.body.emailId;
});

// 15. Retrieve User Delivered Emails in Inbox
runTest('GET /api/emails - Retrieve Delivered Mailbox with Unread Count', () => {
  const res = createMockRes();
  handleEmailRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    '/api/emails',
    'GET',
    {},
    {}
  );
  assert(res.statusCode === 200, 'Status must be 200');
  assert(Array.isArray(res.body.emails) && res.body.emails.length >= 1, 'Inbox must contain delivered emails');
  assert(typeof res.body.unreadCount === 'number', 'Unread count missing');
});

// 16. Read Specific Delivered Email & Mark as Read
runTest('GET /api/emails/:id - Read Email Details and Verify Delivery Content', () => {
  const res = createMockRes();
  handleEmailRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    `/api/emails/${testEmailId}`,
    'GET',
    {},
    {}
  );
  assert(res.statusCode === 200, 'Status must be 200');
  assert(res.body.email.subject === 'TripNext Booking & Travel Confirmation', 'Email subject mismatch');
  assert(res.body.email.status === 'Delivered', 'Email status is not Delivered');
  assert(res.body.email.is_read === 1, 'Email was not marked as read on open');
});

// 17. One-Click Share Itinerary via Email
runTest('POST /api/emails/share-itinerary - One-Click Itinerary Email Delivery', () => {
  const res = createMockRes();
  handleEmailRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    '/api/emails/share-itinerary',
    'POST',
    {
      itineraryId: testItinId,
      recipientEmail: 'user@tripnext.com',
      personalNote: 'Here is our detailed day-wise Tokyo schedule in INR.'
    },
    {}
  );
  assert(res.statusCode === 200, 'Status must be 200');
  assert(res.body.deliveryStatus === 'Delivered', 'Itinerary email delivery status must be Delivered');
});

let testFlightId = null;
let testFlightBookingRef = '';
let testFlightBookingId = null;
let testTxnId = '';

// 18. Flight Search API (GET /api/flights)
runTest('GET /api/flights - Retrieve Scheduled Airlines & Route Filtering', () => {
  const res = createMockRes();
  handleFlightRoutes({ headers: {} }, res, '/api/flights', 'GET', {}, { destination: 'Goa' });
  assert(res.statusCode === 200, 'Status must be 200');
  assert(Array.isArray(res.body.flights) && res.body.flights.length >= 1, 'Expected at least 1 flight to Goa');
  testFlightId = res.body.flights[0].id;
  assert(res.body.flights[0].airline, 'Airline name missing');
  assert(res.body.flights[0].price > 0, 'Price must be positive');
});

// 19. Airports Metadata API (GET /api/flights/airports)
runTest('GET /api/flights/airports - Airport Origins & Destinations Dropdowns', () => {
  const res = createMockRes();
  handleFlightRoutes({ headers: {} }, res, '/api/flights/airports', 'GET', {}, {});
  assert(res.statusCode === 200, 'Status must be 200');
  assert(Array.isArray(res.body.origins) && res.body.origins.length >= 5, 'Origins list missing');
  assert(Array.isArray(res.body.destinations) && res.body.destinations.length >= 10, 'Destinations list missing');
});

// 20. Single Flight Details (GET /api/flights/:id)
runTest('GET /api/flights/:id - Retrieve Specific Flight Details by ID', () => {
  const res = createMockRes();
  handleFlightRoutes({ headers: {} }, res, `/api/flights/${testFlightId}`, 'GET', {}, {});
  assert(res.statusCode === 200, 'Status must be 200');
  assert(res.body.flight && res.body.flight.id === testFlightId, 'Flight ID mismatch');
});

// 21. Book Flight Service (POST /api/bookings with serviceType Flight)
runTest('POST /api/bookings - Book Flight with Passenger Details', () => {
  const res = createMockRes();
  handleBookingRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    '/api/bookings',
    'POST',
    {
      serviceType: 'Flight',
      providerName: 'IndiGo',
      serviceTitle: '6E-2041 New Delhi to Goa (Economy)',
      checkInDate: '2026-12-10',
      guestCount: 1,
      totalPrice: 4850.0,
      currency: 'INR',
      guestName: 'Rahul Sharma',
      advancePaid: 4850.0,
      balanceDue: 0,
      notes: 'Seat: Window | Phone: +91 98765 43210'
    },
    {}
  );
  assert(res.statusCode === 200 || res.statusCode === 201, `Expected 200 or 201 but got ${res.statusCode}`);
  assert(res.body.bookingRef && res.body.bookingRef.startsWith('BK-FLT-'), 'Flight booking reference must start with BK-FLT-');
  testFlightBookingRef = res.body.bookingRef;
  testFlightBookingId = res.body.bookingId;
});

// 22. Payment Gateway Process API (POST /api/payments/process - UPI)
runTest('POST /api/payments/process - Authorize UPI Payment & Generate Tax Invoice', () => {
  const res = createMockRes();
  handlePaymentRoutes(
    { headers: { authorization: `Bearer ${authToken}` }, socket: { remoteAddress: '127.0.0.1' } },
    res,
    '/api/payments/process',
    'POST',
    {
      bookingId: testFlightBookingId,
      bookingRef: testFlightBookingRef,
      amount: 4850.0,
      advanceAmount: 4850.0,
      balanceAmount: 0,
      paymentMethod: 'UPI',
      paymentDetails: { upiId: 'user@okhdfcbank', qrScanned: true },
      currency: 'INR'
    },
    {}
  );
  assert(res.statusCode === 200, `Expected 200 but got ${res.statusCode}`);
  assert(res.body.success === true, 'Payment failed');
  assert(res.body.transactionId && res.body.transactionId.startsWith('TXN-'), 'Invalid transaction ID format');
  assert(res.body.receipt && res.body.receipt.gstAmount, 'Receipt GST amount missing');
  testTxnId = res.body.transactionId;
});

// 23. Payment Receipt API (GET /api/payments/receipt/:txnId)
runTest('GET /api/payments/receipt/:txnId - Retrieve Verified Transaction Receipt', () => {
  const res = createMockRes();
  handlePaymentRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    `/api/payments/receipt/${testTxnId}`,
    'GET',
    {},
    {}
  );
  assert(res.statusCode === 200, `Expected 200 but got ${res.statusCode}`);
  assert(res.body.receipt.transaction_id === testTxnId, 'Transaction ID mismatch');
  assert(res.body.receipt.baseAmount && res.body.receipt.gstAmount, 'GST itemization missing');
});

// 24. Payment History API (GET /api/payments/history)
runTest('GET /api/payments/history - List User Payment Transactions', () => {
  const res = createMockRes();
  handlePaymentRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    res,
    '/api/payments/history',
    'GET',
    {},
    {}
  );
  assert(res.statusCode === 200, `Expected 200 but got ${res.statusCode}`);
  assert(Array.isArray(res.body.payments) && res.body.payments.length >= 1, 'Expected at least 1 payment record');
});

// Clean up test itinerary
if (testItinId) {
  const delRes = createMockRes();
  handleItineraryRoutes(
    { headers: { authorization: `Bearer ${authToken}` } },
    delRes,
    `/api/itineraries/${testItinId}`,
    'DELETE',
    {},
    {}
  );
}

console.log('\n----------------------------------------------------------------');
console.log(`End-to-End API Tests: Passed: ${passed} | Failed: ${failed}`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
