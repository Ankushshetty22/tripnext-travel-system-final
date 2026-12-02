// Booking Routes: Services, Bookings, Vouchers & Tiered Cancellation/Refunds (Supabase Edition)
const crypto = require('node:crypto');
const { getSupabase } = require('../db/supabase');
const { authenticate, logSystemAction } = require('../middleware/auth');

const CANCELLATION_POLICIES = {
  Flight: {
    label: 'Scheduled Airline Flight Policy',
    tiers: [
      { id: 'early', minDays: 15, label: '15+ Days Before Departure', refundPercent: 90, badge: '10% Airline Processing Fee' },
      { id: 'standard', minDays: 7, label: '7 – 14 Days Before Departure', refundPercent: 65, badge: '35% Cancellation Charge' },
      { id: 'late', minDays: 2, label: '2 – 6 Days Before Departure', refundPercent: 30, badge: '70% Late Penalty' },
      { id: 'last_min', minDays: -9999, label: 'Under 48 Hours (< 2 Days)', refundPercent: 0, badge: 'Non-Refundable Window' }
    ]
  },
  Resort: {
    label: 'Luxury Resort Reservation Policy',
    tiers: [
      { id: 'early', minDays: 15, label: '15+ Days Before Check-in', refundPercent: 100, badge: 'Free Cancellation (Full Refund)' },
      { id: 'standard', minDays: 7, label: '7 – 14 Days Before Check-in', refundPercent: 75, badge: '25% Resort Retention Fee' },
      { id: 'late', minDays: 2, label: '2 – 6 Days Before Check-in', refundPercent: 40, badge: '60% Late Retention Fee' },
      { id: 'last_min', minDays: -9999, label: 'Under 48 Hours (< 2 Days)', refundPercent: 10, badge: '90% First-Night Retention' }
    ]
  },
  Hotel: {
    label: 'Hotel & Heritage Stay Policy',
    tiers: [
      { id: 'early', minDays: 15, label: '15+ Days Before Check-in', refundPercent: 100, badge: 'Free Cancellation (Full Refund)' },
      { id: 'standard', minDays: 7, label: '7 – 14 Days Before Check-in', refundPercent: 80, badge: '20% Hotel Service Charge' },
      { id: 'late', minDays: 2, label: '2 – 6 Days Before Check-in', refundPercent: 50, badge: '50% Late Stay Charge' },
      { id: 'last_min', minDays: -9999, label: 'Under 48 Hours (< 2 Days)', refundPercent: 0, badge: 'Same-Day / 48h Forfeiture' }
    ]
  },
  Default: {
    label: 'Tour, Activity & Transit Policy',
    tiers: [
      { id: 'early', minDays: 15, label: '15+ Days Before Travel', refundPercent: 100, badge: 'Free Cancellation (Full Refund)' },
      { id: 'standard', minDays: 7, label: '7 – 14 Days Before Travel', refundPercent: 100, badge: 'Free Cancellation' },
      { id: 'late', minDays: 2, label: '2 – 6 Days Before Travel', refundPercent: 50, badge: '50% Operator Fee' },
      { id: 'last_min', minDays: -9999, label: 'Under 48 Hours (< 2 Days)', refundPercent: 0, badge: 'Non-Refundable Window' }
    ]
  }
};

async function calculateCancellationBreakdown(supabase, booking, simulateDays = null) {
  let details = {};
  try {
    details = booking.details ? (typeof booking.details === 'string' ? JSON.parse(booking.details) : booking.details) : {};
  } catch (e) {}

  let completedPaid = 0;
  if (supabase && booking.id > 0) {
    const { data: paidRows } = await supabase
      .from('payments')
      .select('amount')
      .eq('booking_id', booking.id)
      .eq('payment_status', 'Completed');
    completedPaid = (paidRows || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
  }

  let amountPaid = completedPaid > 0
    ? completedPaid
    : (details.paymentMethod === 'Cash' && !details.paymentStatus ? 0 : Number(details.advancePaid !== undefined ? details.advancePaid : booking.total_price));

  if (details.paymentMethod === 'Cash' && completedPaid === 0) {
    amountPaid = 0;
  }

  let daysBeforeTravel = 0;
  if (simulateDays !== null && simulateDays !== undefined && !isNaN(parseInt(simulateDays, 10))) {
    daysBeforeTravel = parseInt(simulateDays, 10);
  } else {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const travelDate = new Date(booking.check_in_date || new Date());
    travelDate.setHours(0, 0, 0, 0);
    daysBeforeTravel = Math.round((travelDate.getTime() - today.getTime()) / 86400000);
  }

  const normalizedType = booking.service_type === 'Stay' ? 'Hotel' : booking.service_type;
  const policyGroup = CANCELLATION_POLICIES[normalizedType] || CANCELLATION_POLICIES.Default;
  const activeTier = policyGroup.tiers.find(t => daysBeforeTravel >= t.minDays) || policyGroup.tiers[policyGroup.tiers.length - 1];

  const refundPercent = amountPaid === 0 ? 100 : activeTier.refundPercent;
  const refundAmount = Math.round(amountPaid * (refundPercent / 100));
  const cancellationFee = Math.max(0, Math.round(amountPaid - refundAmount));

  return {
    bookingRef: booking.booking_ref,
    serviceType: booking.service_type,
    serviceTitle: booking.service_title,
    providerName: booking.provider_name,
    checkInDate: booking.check_in_date,
    checkOutDate: booking.check_out_date,
    totalPrice: Number(booking.total_price),
    amountPaid,
    paymentMethod: details.paymentMethod || 'UPI / Card',
    daysBeforeTravel,
    policyLabel: policyGroup.label,
    tiers: policyGroup.tiers,
    activeTier,
    refundPercent,
    refundAmount,
    cancellationFee,
    alreadyCancelled: booking.status === 'Cancelled'
  };
}

async function handleBookingRoutes(req, res, pathname, method, body, query) {
  const supabase = getSupabase();

  // 1. GET /api/services
  if (pathname === '/api/services' && method === 'GET') {
    const { destination, type } = query;
    const { data: rawServices, error } = await supabase
      .from('services')
      .select('*, destinations(name, country)')
      .order('rating', { ascending: false });

    if (error) return res.json({ error: error.message }, 500);

    let services = (rawServices || []).map(s => ({
      ...s,
      destination_name: s.destinations ? s.destinations.name : '',
      country: s.destinations ? s.destinations.country : '',
      details: s.details ? (typeof s.details === 'string' ? JSON.parse(s.details) : s.details) : {}
    }));

    if (destination) {
      const qDest = destination.toLowerCase();
      services = services.filter(s =>
        (s.destination_name || '').toLowerCase().includes(qDest) ||
        (s.title || '').toLowerCase().includes(qDest)
      );
    }

    if (type && type !== 'All') {
      if (type === 'Stay') {
        services = services.filter(s => ['Stay', 'Hotel', 'Resort'].includes(s.service_type));
      } else if (type === 'Hotel') {
        services = services.filter(s => s.service_type === 'Hotel' || (s.service_type === 'Stay' && !s.title.includes('Resort')));
      } else if (type === 'Resort') {
        services = services.filter(s => s.service_type === 'Resort' || (s.service_type === 'Stay' && s.title.includes('Resort')));
      } else {
        services = services.filter(s => s.service_type === type);
      }
    }

    return res.json({ success: true, services });
  }

  // 2. POST /api/bookings
  if (pathname === '/api/bookings' && method === 'POST') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const {
      itineraryId, serviceType, providerName, serviceTitle,
      checkInDate, checkOutDate, guestCount, totalPrice, currency, guestName, notes
    } = body;

    if (!serviceTitle || !checkInDate || !totalPrice) {
      return res.json({ error: 'Missing required booking details (title, date, price).' }, 400);
    }

    const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
    let prefix = 'SRV';
    if (serviceType === 'Hotel') prefix = 'HTL';
    else if (serviceType === 'Resort') prefix = 'RST';
    else if (serviceType === 'Flight') prefix = 'FLT';
    else if (serviceType === 'Transport') prefix = 'TRP';
    else if (serviceType === 'Activity') prefix = 'ACT';
    else if (serviceType) prefix = serviceType.substring(0, 3).toUpperCase();
    const bookingRef = `BK-${prefix}-${randomHex}`;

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

    const { data: insertedBooking, error } = await supabase
      .from('bookings')
      .insert({
        booking_ref: bookingRef,
        user_id: auth.user.id,
        itinerary_id: itineraryId ? parseInt(itineraryId, 10) : null,
        service_type: serviceType || 'Stay',
        provider_name: providerName || 'TripNext Direct',
        service_title: serviceTitle,
        check_in_date: checkInDate,
        check_out_date: checkOutDate || null,
        guest_count: parseInt(guestCount, 10) || 1,
        total_price: parseFloat(totalPrice),
        currency: currency || 'INR',
        status: 'Confirmed',
        details
      })
      .select('id')
      .single();

    if (error) return res.json({ error: error.message }, 500);
    const bookingId = insertedBooking.id;

    if (itineraryId) {
      const categoryMap = { Stay: 'Stay', Hotel: 'Stay', Resort: 'Stay', Transport: 'Transport', Flight: 'Transport', Activity: 'Activities' };
      const expCategory = categoryMap[serviceType] || 'Miscellaneous';
      await supabase.from('expenses').insert({
        user_id: auth.user.id,
        itinerary_id: parseInt(itineraryId, 10),
        booking_id: bookingId,
        title: `Booking: ${serviceTitle}`,
        category: expCategory,
        amount: parseFloat(totalPrice),
        currency: currency || 'INR',
        expense_date: checkInDate,
        payment_method: 'Online Booking',
        notes: `Auto-logged from booking ref #${bookingRef}`
      });
    }

    try {
      const emailSubject = `Booking Confirmed: ${serviceTitle} (${bookingRef})`;
      const emailHtml = `
        <h3 style="color: #047857;">Booking Confirmation Voucher</h3>
        <p>Dear <strong>${guestName || auth.user.name}</strong>,</p>
        <p>Your booking for <strong>${serviceTitle}</strong> has been successfully confirmed!</p>
        <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
          <tr style="background: #f8fafc;"><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Booking Reference</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong style="color: #2563eb; font-family: monospace;">${bookingRef}</strong></td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Service Type</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${serviceType || 'Stay'}</td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Total Booking Amount</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: bold;">₹${parseFloat(totalPrice).toLocaleString('en-IN')} INR</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Advance Paid</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0; color: #047857; font-weight: bold;">₹${advancePaid.toLocaleString('en-IN')} INR (via ${paymentMethod}) ✓</td></tr>
        </table>
      `;
      await supabase.from('emails').insert({
        user_id: auth.user.id,
        sender: 'bookings@tripnext.com',
        recipient: auth.user.email,
        subject: emailSubject,
        body_html: emailHtml,
        status: 'Delivered',
        email_type: 'Booking Confirmation',
        is_read: 0
      });
    } catch (e) {
      console.error('[Email Auto-Dispatch Error]', e.message);
    }

    await logSystemAction(auth.user.id, 'BOOKING_CREATED', `Confirmed booking ${bookingRef} for ${serviceTitle}`);
    return res.json({ success: true, message: 'Booking confirmed successfully! Voucher generated.', bookingRef, bookingId }, 201);
  }

  // 3. GET /api/bookings
  if (pathname === '/api/bookings' && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { data: bookings, error } = await supabase
      .from('bookings')
      .select('*, itineraries(title, destination)')
      .eq('user_id', auth.user.id)
      .order('created_at', { ascending: false });

    if (error) return res.json({ error: error.message }, 500);

    const parsed = (bookings || []).map(b => ({
      ...b,
      itinerary_title: b.itineraries ? b.itineraries.title : null,
      destination: b.itineraries ? b.itineraries.destination : null,
      details: b.details ? JSON.parse(b.details) : {}
    }));
    return res.json({ success: true, bookings: parsed });
  }

  // 4. GET /api/bookings/:ref/cancellation-preview
  const previewMatch = pathname.match(/^\/api\/bookings\/([A-Za-z0-9_-]+)\/cancellation-preview$/);
  if (previewMatch && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const ref = previewMatch[1];
    const { data: booking } = await supabase
      .from('bookings')
      .select('*')
      .eq('booking_ref', ref)
      .maybeSingle();

    if (!booking || (booking.user_id !== auth.user.id && auth.user.role !== 'admin')) {
      return res.json({ error: 'Booking not found or unauthorized.' }, 404);
    }

    const simulateDays = query && query.simulateDays !== undefined ? query.simulateDays : null;
    const preview = await calculateCancellationBreakdown(supabase, booking, simulateDays);
    return res.json({ success: true, preview });
  }

  // 5. POST /api/bookings/:ref/cancel
  const cancelMatch = pathname.match(/^\/api\/bookings\/([A-Za-z0-9_-]+)\/cancel$/);
  if (cancelMatch && method === 'POST') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const ref = cancelMatch[1];
    const { data: booking } = await supabase
      .from('bookings')
      .select('*')
      .eq('booking_ref', ref)
      .maybeSingle();

    if (!booking || (booking.user_id !== auth.user.id && auth.user.role !== 'admin')) {
      return res.json({ error: 'Booking not found or unauthorized.' }, 404);
    }
    if (booking.status === 'Cancelled') {
      return res.json({ error: `Booking ${ref} has already been cancelled and refunded.` }, 400);
    }

    const { reason = 'Change in travel plans', simulateDays = null } = body || {};
    const breakdown = await calculateCancellationBreakdown(supabase, booking, simulateDays);
    const refundRef = `REF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const cancelledAt = new Date().toISOString();

    let existingDetails = {};
    try { existingDetails = booking.details ? JSON.parse(booking.details) : {}; } catch (e) {}

    const updatedDetails = {
      ...existingDetails,
      cancelledAt,
      cancellationReason: reason,
      refundRef,
      daysBeforeTravel: breakdown.daysBeforeTravel,
      appliedPolicyTier: breakdown.activeTier.label,
      refundPercent: breakdown.refundPercent,
      refundAmount: breakdown.refundAmount,
      cancellationFee: breakdown.cancellationFee,
      paymentStatus: breakdown.refundAmount > 0 ? 'Refunded' : 'Cancelled (No Refund)'
    };

    await supabase
      .from('bookings')
      .update({ status: 'Cancelled', details: JSON.stringify(updatedDetails) })
      .eq('id', booking.id);

    const { data: existingPayments } = await supabase
      .from('payments')
      .select('id, payment_details')
      .eq('booking_id', booking.id);

    const newPayStatus = breakdown.refundAmount > 0 ? (breakdown.cancellationFee > 0 ? 'Partially Refunded' : 'Refunded') : 'Cancelled';
    for (const p of (existingPayments || [])) {
      let pDetails = {};
      try { pDetails = p.payment_details ? JSON.parse(p.payment_details) : {}; } catch (e) {}
      pDetails.refundRef = refundRef;
      pDetails.refundAmount = breakdown.refundAmount;
      pDetails.cancellationFee = breakdown.cancellationFee;
      pDetails.cancelledAt = cancelledAt;

      await supabase
        .from('payments')
        .update({ payment_status: newPayStatus, payment_details: JSON.stringify(pDetails) })
        .eq('id', p.id);
    }

    if (booking.itinerary_id) {
      if (breakdown.cancellationFee === 0) {
        await supabase.from('expenses').delete().eq('booking_id', booking.id);
      } else {
        const { data: linkedExpenses } = await supabase
          .from('expenses')
          .select('id')
          .eq('booking_id', booking.id)
          .order('id', { ascending: true });

        if (linkedExpenses && linkedExpenses.length > 0) {
          await supabase
            .from('expenses')
            .update({
              title: `Cancellation Fee (${booking.service_type}): ${booking.service_title}`,
              amount: breakdown.cancellationFee,
              notes: `Retained cancellation fee after ${breakdown.refundPercent}% refund (${refundRef}) on ${booking.booking_ref}`
            })
            .eq('id', linkedExpenses[0].id);

          for (let i = 1; i < linkedExpenses.length; i++) {
            await supabase.from('expenses').delete().eq('id', linkedExpenses[i].id);
          }
        }
      }
    }

    try {
      const { data: targetUser } = await supabase
        .from('users')
        .select('id, name, email')
        .eq('id', booking.user_id)
        .maybeSingle();

      if (targetUser) {
        await supabase.from('emails').insert({
          user_id: targetUser.id,
          sender: 'refunds@tripnext.com',
          recipient: targetUser.email,
          subject: `Booking Cancelled & Refund Processed: ${booking.service_title} (${booking.booking_ref})`,
          body_html: `
            <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; border: 1px solid #fecaca; border-radius: 8px; overflow: hidden;">
              <div style="background: #dc2626; padding: 18px; color: #ffffff; text-align: center;">
                <h2 style="margin: 0; font-size: 20px;">Booking Cancellation & Refund Receipt</h2>
              </div>
              <div style="padding: 20px; color: #1e293b;">
                <p>Dear <strong>${targetUser.name}</strong>,</p>
                <p>Your cancellation for <strong>${booking.service_title}</strong> (${booking.service_type}) is processed.</p>
                <p><strong>Refund Ref:</strong> ${refundRef} | <strong>Applied Rule:</strong> ${breakdown.activeTier.label} (${breakdown.refundPercent}% Refund)</p>
                <p><strong>Net Refund Credited:</strong> ₹${breakdown.refundAmount.toLocaleString('en-IN')} INR ✓</p>
              </div>
            </div>
          `,
          status: 'Delivered',
          email_type: 'Refund Receipt',
          is_read: 0
        });
      }
    } catch (e) {
      console.error('[Cancel Email Error]', e.message);
    }

    await logSystemAction(auth.user.id, 'BOOKING_CANCELLED', `Cancelled ${booking.booking_ref} | Refund ₹${breakdown.refundAmount}`);
    return res.json({
      success: true,
      message: breakdown.refundAmount > 0
        ? `Booking ${booking.booking_ref} cancelled! ₹${breakdown.refundAmount.toLocaleString('en-IN')} (${breakdown.refundPercent}%) refund processed (${refundRef}).`
        : `Booking ${booking.booking_ref} cancelled per ${breakdown.activeTier.label} policy.`,
      cancellation: {
        bookingRef: booking.booking_ref,
        status: 'Cancelled',
        refundRef,
        refundAmount: breakdown.refundAmount,
        cancellationFee: breakdown.cancellationFee,
        refundPercent: breakdown.refundPercent,
        daysBeforeTravel: breakdown.daysBeforeTravel,
        appliedTier: breakdown.activeTier.label,
        reason
      }
    });
  }

  // 6. GET /api/bookings/:ref
  const refMatch = pathname.match(/^\/api\/bookings\/([A-Za-z0-9_-]+)$/);
  if (refMatch && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const ref = refMatch[1];
    const { data: booking } = await supabase
      .from('bookings')
      .select('*, users(name, email), itineraries(title)')
      .eq('booking_ref', ref)
      .maybeSingle();

    if (!booking || (booking.user_id !== auth.user.id && auth.user.role !== 'admin')) {
      return res.json({ error: 'Booking voucher not found.' }, 404);
    }

    return res.json({
      success: true,
      booking: {
        ...booking,
        user_name: booking.users ? booking.users.name : auth.user.name,
        user_email: booking.users ? booking.users.email : auth.user.email,
        itinerary_title: booking.itineraries ? booking.itineraries.title : null,
        details: booking.details ? JSON.parse(booking.details) : {}
      }
    });
  }

  return null;
}

module.exports = { handleBookingRoutes, calculateCancellationBreakdown, CANCELLATION_POLICIES };
