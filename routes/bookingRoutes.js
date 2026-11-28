// Booking Routes: Book Services (transport, stay, activities)
const { db } = require('../db/database');
const { authenticate, logSystemAction } = require('../middleware/auth');
const crypto = require('node:crypto');

function handleBookingRoutes(req, res, pathname, method, body, query) {
  // 1. GET /api/services (Browse available stay/transport/activity services)
  if (pathname === '/api/services' && method === 'GET') {
    const { destination, type } = query;
    let sql = `
      SELECT s.*, d.name as destination_name, d.country
      FROM services s
      LEFT JOIN destinations d ON d.id = s.destination_id
      WHERE 1=1
    `;
    const params = [];

    if (destination) {
      sql += ` AND (d.name LIKE ? OR s.title LIKE ?)`;
      params.push(`%${destination}%`, `%${destination}%`);
    }
    if (type && type !== 'All') {
      if (type === 'Stay') {
        sql += ` AND s.service_type IN ('Stay', 'Hotel', 'Resort')`;
      } else if (type === 'Hotel') {
        sql += ` AND (s.service_type = 'Hotel' OR (s.service_type = 'Stay' AND s.title NOT LIKE '%Resort%'))`;
      } else if (type === 'Resort') {
        sql += ` AND (s.service_type = 'Resort' OR (s.service_type = 'Stay' AND s.title LIKE '%Resort%'))`;
      } else {
        sql += ` AND s.service_type = ?`;
        params.push(type);
      }
    }

    sql += ` ORDER BY s.rating DESC`;
    const services = db.prepare(sql).all(...params).map(s => ({
      ...s,
      details: s.details ? JSON.parse(s.details) : {}
    }));

    return res.json({ success: true, services });
  }

  // 2. POST /api/bookings (Book Services)
  if (pathname === '/api/bookings' && method === 'POST') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const {
      serviceId,
      itineraryId,
      serviceType,
      providerName,
      serviceTitle,
      checkInDate,
      checkOutDate,
      guestCount,
      totalPrice,
      currency,
      guestName,
      notes
    } = body;

    if (!serviceTitle || !checkInDate || !totalPrice) {
      return res.json({ error: 'Missing required booking details (title, date, price).' }, 400);
    }

    // Generate unique booking reference ID
    const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
    let prefix = 'SRV';
    if (serviceType === 'Hotel') prefix = 'HTL';
    else if (serviceType === 'Resort') prefix = 'RST';
    else if (serviceType === 'Flight') prefix = 'FLT';
    else if (serviceType === 'Transport') prefix = 'TRP';
    else if (serviceType === 'Activity') prefix = 'ACT';
    else if (serviceType) prefix = serviceType.substring(0, 3).toUpperCase();
    const bookingRef = `BK-${prefix}-${randomHex}`;

    const insert = db.prepare(`
      INSERT INTO bookings (
        booking_ref, user_id, itinerary_id, service_type, provider_name,
        service_title, check_in_date, check_out_date, guest_count, total_price,
        currency, status, details
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', ?)
    `);

    const advancePaid = parseFloat(body.advancePaid) || parseFloat(totalPrice);
    const balanceDue = parseFloat(body.balanceDue) || 0;
    const paymentMethod = body.paymentMethod || 'UPI / Scanner';

    const details = JSON.stringify({
      guestName: guestName || auth.user.name,
      notes: notes || '',
      bookedAt: new Date().toISOString(),
      advancePaid,
      balanceDue,
      paymentMethod
    });

    const result = insert.run(
      bookingRef,
      auth.user.id,
      itineraryId ? parseInt(itineraryId) : null,
      serviceType || 'Stay',
      providerName || 'TripNext Direct',
      serviceTitle,
      checkInDate,
      checkOutDate || null,
      parseInt(guestCount) || 1,
      parseFloat(totalPrice),
      currency || 'INR',
      details
    );

    const bookingId = result.lastInsertRowid;

    // If an itineraryId is provided, also automatically link an expense entry
    if (itineraryId) {
      const categoryMap = {
        Stay: 'Stay',
        Hotel: 'Stay',
        Resort: 'Stay',
        Transport: 'Transport',
        Activity: 'Activities'
      };
      const expCategory = categoryMap[serviceType] || 'Miscellaneous';

      db.prepare(`
        INSERT INTO expenses (user_id, itinerary_id, booking_id, title, category, amount, currency, expense_date, payment_method, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Online Booking', ?)
      `).run(
        auth.user.id,
        parseInt(itineraryId),
        bookingId,
        `Booking: ${serviceTitle}`,
        expCategory,
        parseFloat(totalPrice),
        currency || 'INR',
        checkInDate,
        `Auto-logged from booking ref #${bookingRef}`
      );
    }

    // Auto-deliver confirmation email to user inbox
    try {
      const emailSubject = `Booking Confirmed: ${serviceTitle} (${bookingRef})`;
      const emailHtml = `
        <h3 style="color: #047857;">Booking Confirmation Voucher</h3>
        <p>Dear <strong>${guestName || auth.user.name}</strong>,</p>
        <p>Your booking for <strong>${serviceTitle}</strong> has been successfully confirmed!</p>
        <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
          <tr style="background: #f8fafc;"><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Booking Reference</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong style="color: #2563eb; font-family: monospace;">${bookingRef}</strong></td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Service Type</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${serviceType || 'Stay'}</td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Provider</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${providerName || 'TripNext Direct'}</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Check-In Date</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${checkInDate}</td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Check-Out Date</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${checkOutDate || 'Single Day'}</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Guests</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${parseInt(guestCount) || 1} Guest(s)</td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Total Booking Amount</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: bold;">₹${parseFloat(totalPrice).toLocaleString('en-IN')} INR</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Advance Deposit Paid</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0; color: #047857; font-weight: bold;">₹${advancePaid.toLocaleString('en-IN')} INR (via ${paymentMethod}) ✓</td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Balance Payable at Check-in</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0; color: #b45309; font-weight: bold;">₹${balanceDue.toLocaleString('en-IN')} INR</td></tr>
        </table>
        <p>This booking expense has been automatically logged into your TripNext trip budget tracker.</p>
        <p>Thank you for booking with TripNext!</p>
      `;

      db.prepare(`
        INSERT INTO emails (user_id, sender, recipient, subject, body_html, status, email_type, is_read)
        VALUES (?, 'bookings@tripnext.com', ?, ?, ?, 'Delivered', 'Booking Confirmation', 0)
      `).run(auth.user.id, auth.user.email, emailSubject, emailHtml);
    } catch (e) {
      console.error('[Email Auto-Dispatch Error]', e);
    }

    logSystemAction(auth.user.id, 'BOOKING_CREATED', `Confirmed booking ${bookingRef} for ${serviceTitle}`);

    return res.json({
      success: true,
      message: 'Booking confirmed successfully! Voucher generated.',
      bookingRef,
      bookingId
    }, 201);
  }

  // 3. GET /api/bookings (List current user's bookings)
  if (pathname === '/api/bookings' && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const bookings = db.prepare(`
      SELECT b.*, i.title as itinerary_title, i.destination
      FROM bookings b
      LEFT JOIN itineraries i ON i.id = b.itinerary_id
      WHERE b.user_id = ?
      ORDER BY b.created_at DESC
    `).all(auth.user.id);

    const parsed = bookings.map(b => ({
      ...b,
      details: b.details ? JSON.parse(b.details) : {}
    }));

    return res.json({ success: true, bookings: parsed });
  }

  // 4. GET /api/bookings/:ref (Get voucher details)
  const refMatch = pathname.match(/^\/api\/bookings\/([A-Za-z0-9_-]+)$/);
  if (refMatch && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const ref = refMatch[1];
    const booking = db.prepare(`
      SELECT b.*, u.name as user_name, u.email as user_email, i.title as itinerary_title
      FROM bookings b
      JOIN users u ON u.id = b.user_id
      LEFT JOIN itineraries i ON i.id = b.itinerary_id
      WHERE b.booking_ref = ? AND (b.user_id = ? OR ? = 'admin')
    `).get(ref, auth.user.id, auth.user.role);

    if (!booking) {
      return res.json({ error: 'Booking voucher not found.' }, 404);
    }

    return res.json({
      success: true,
      booking: {
        ...booking,
        details: booking.details ? JSON.parse(booking.details) : {}
      }
    });
  }

  return null;
}

module.exports = { handleBookingRoutes };
