// Payment Routes: Payment Gateway Processing & Tax Invoicing (Supabase Edition)
const crypto = require('node:crypto');
const { getSupabase } = require('../db/supabase');
const { authenticate, logSystemAction } = require('../middleware/auth');

async function handlePaymentRoutes(req, res, pathname, method, body) {
  const supabase = getSupabase();

  // 1. POST /api/payments/process
  if (pathname === '/api/payments/process' && method === 'POST') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { bookingId, bookingRef, amount, advanceAmount, balanceAmount, paymentMethod, paymentDetails = {}, currency = 'INR' } = body;
    const payAmount = parseFloat(amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      return res.json({ error: 'Valid payment amount is required.' }, 400);
    }
    if (!paymentMethod) {
      return res.json({ error: 'Payment method is required (UPI, Card, NetBanking, Cash).' }, 400);
    }

    let booking = null;
    if (bookingId) {
      const { data } = await supabase.from('bookings').select('*').eq('id', bookingId).eq('user_id', auth.user.id).maybeSingle();
      booking = data;
    } else if (bookingRef) {
      const { data } = await supabase.from('bookings').select('*').eq('booking_ref', bookingRef).eq('user_id', auth.user.id).maybeSingle();
      booking = data;
    }

    if (!booking) {
      return res.json({ error: 'Valid booking could not be located for this transaction.' }, 404);
    }

    let safePaymentDetails = {};
    if (paymentMethod === 'Card') {
      const { cardNumber, cardHolder, expiry, cvv } = paymentDetails;
      if (!cardNumber || !expiry || !cvv) {
        return res.json({ error: 'Card number, expiry date, and CVV are required.' }, 400);
      }
      const cleanNum = String(cardNumber).replace(/\s+/g, '');
      if (cleanNum.length < 13 || cleanNum.length > 19) {
        return res.json({ error: 'Invalid card number length.' }, 400);
      }
      const last4 = cleanNum.slice(-4);
      let brand = 'RuPay';
      if (/^4/.test(cleanNum)) brand = 'Visa';
      else if (/^5[1-5]/.test(cleanNum)) brand = 'Mastercard';
      else if (/^3[47]/.test(cleanNum)) brand = 'American Express';

      safePaymentDetails = { cardBrand: brand, last4: `•••• •••• •••• ${last4}`, cardHolder: cardHolder || auth.user.name, expiry };
    } else if (paymentMethod === 'UPI') {
      const { upiId, qrScanned } = paymentDetails;
      if (!qrScanned && !paymentDetails.demoInstantPay && (!upiId || !upiId.includes('@'))) {
        return res.json({ error: 'Please enter a valid UPI VPA.' }, 400);
      }
      safePaymentDetails = {
        upiId: upiId || `${auth.user.phone ? auth.user.phone.replace(/\D/g, '') : '9876543210'}@upi`,
        provider: qrScanned ? 'TripNext Dynamic BharatQR' : 'Unified Payments Interface (UPI 2.0)'
      };
    } else if (paymentMethod === 'NetBanking') {
      safePaymentDetails = { bankName: paymentDetails.bankName || 'HDFC Bank', channel: 'Instant IMPS / NEFT Settlement' };
    } else {
      safePaymentDetails = { mode: 'Pay at Property / Advance Guarantee' };
    }

    const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const randPart = crypto.randomBytes(4).toString('hex').toUpperCase();
    const transactionId = `TXN-${datePart}-${randPart}`;
    const gatewaySignature = crypto.createHmac('sha256', 'TripNextSecretSalt_2026')
      .update(`${transactionId}:${booking.id}:${payAmount}`)
      .digest('hex');

    const advAmt = advanceAmount !== undefined ? parseFloat(advanceAmount) : payAmount;
    const balAmt = balanceAmount !== undefined ? parseFloat(balanceAmount) : Math.max(0, booking.total_price - advAmt);

    const { error: payErr } = await supabase.from('payments').insert({
      transaction_id: transactionId,
      booking_id: booking.id,
      user_id: auth.user.id,
      amount: payAmount,
      advance_amount: advAmt,
      balance_amount: balAmt,
      currency,
      payment_method: paymentMethod,
      payment_status: 'Completed',
      payment_provider: 'TripNext Payment Gateway',
      gateway_signature: gatewaySignature,
      payment_details: JSON.stringify(safePaymentDetails)
    });

    if (payErr) return res.json({ error: 'Failed to process payment: ' + payErr.message }, 500);

    let existingDetails = {};
    try { existingDetails = booking.details ? JSON.parse(booking.details) : {}; } catch (e) {}

    const updatedDetails = {
      ...existingDetails,
      paymentStatus: balAmt === 0 ? 'Fully Paid' : 'Advance Paid (Balance Due at Check-in)',
      transactionId,
      paidAt: new Date().toISOString(),
      paymentMethod,
      advancePaid: advAmt,
      balanceDue: balAmt,
      receiptNumber: `REC-${transactionId.replace('TXN-', '')}`
    };

    await supabase.from('bookings').update({ status: 'Confirmed', details: JSON.stringify(updatedDetails) }).eq('id', booking.id);

    if (booking.itinerary_id) {
      let category = 'Stay';
      if (booking.service_type === 'Flight' || booking.service_type === 'Transport') category = 'Transport';
      else if (booking.service_type === 'Activity') category = 'Activities';

      await supabase.from('expenses').insert({
        user_id: auth.user.id,
        itinerary_id: booking.itinerary_id,
        booking_id: booking.id,
        title: `${booking.service_type}: ${booking.service_title}`,
        category,
        amount: payAmount,
        currency,
        expense_date: new Date().toISOString().split('T')[0],
        payment_method: paymentMethod,
        notes: `Paid via TripNext Gateway (${transactionId}). Reference: ${booking.booking_ref}`
      });
    }

    const gstAmount = (payAmount * 0.18 / 1.18).toFixed(2);
    const baseAmount = (payAmount - parseFloat(gstAmount)).toFixed(2);

    await supabase.from('emails').insert({
      user_id: auth.user.id,
      sender: 'billing@tripnext.com',
      recipient: auth.user.email,
      subject: `Payment Receipt & Tax Invoice: ${booking.booking_ref} [${transactionId}]`,
      body_html: `<h3>TripNext Tax Invoice</h3><p>Transaction: <strong>${transactionId}</strong> | Booking: <strong>${booking.booking_ref}</strong></p><p>Amount Paid (${paymentMethod}): <strong>₹${payAmount.toLocaleString('en-IN')} INR</strong> (incl. 18% GST ₹${gstAmount})</p>`,
      status: 'Delivered',
      email_type: 'Payment Invoice',
      is_read: 0
    });

    await logSystemAction(auth.user.id, 'PAYMENT_PROCESSED', `Payment ${transactionId} of ₹${payAmount} processed for ${booking.booking_ref}`);

    return res.json({
      success: true,
      message: 'Payment authorized and booking successfully confirmed!',
      transactionId,
      paymentStatus: 'Completed',
      amount: payAmount,
      currency,
      paymentMethod,
      bookingRef: booking.booking_ref,
      advanceAmount: advAmt,
      balanceAmount: balAmt,
      receipt: {
        transactionId,
        bookingRef: booking.booking_ref,
        serviceTitle: booking.service_title,
        providerName: booking.provider_name,
        serviceType: booking.service_type,
        amount: payAmount,
        advancePaid: advAmt,
        balanceDue: balAmt,
        currency,
        paymentMethod,
        paymentDetails: safePaymentDetails,
        gstAmount,
        baseAmount,
        timestamp: new Date().toISOString()
      }
    });
  }

  // 2. GET /api/payments/receipt/:transactionId
  const receiptMatch = pathname.match(/^\/api\/payments\/receipt\/([A-Za-z0-9\-]+)$/);
  if (receiptMatch && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const transactionId = receiptMatch[1];
    const { data: payment } = await supabase
      .from('payments')
      .select('*, bookings(booking_ref, service_title, service_type, provider_name, check_in_date, check_out_date), users(name, email, phone)')
      .eq('transaction_id', transactionId)
      .maybeSingle();

    if (!payment || (payment.user_id !== auth.user.id && auth.user.role !== 'admin')) {
      return res.json({ error: 'Receipt not found or unauthorized access.' }, 404);
    }

    const gst = (payment.amount * 0.18 / 1.18).toFixed(2);
    const base = (payment.amount - parseFloat(gst)).toFixed(2);

    return res.json({
      success: true,
      receipt: {
        ...payment,
        booking_ref: payment.bookings ? payment.bookings.booking_ref : null,
        service_title: payment.bookings ? payment.bookings.service_title : null,
        service_type: payment.bookings ? payment.bookings.service_type : null,
        provider_name: payment.bookings ? payment.bookings.provider_name : null,
        user_name: payment.users ? payment.users.name : auth.user.name,
        user_email: payment.users ? payment.users.email : auth.user.email,
        payment_details: payment.payment_details ? JSON.parse(payment.payment_details) : {},
        baseAmount: base,
        gstAmount: gst
      }
    });
  }

  // 3. GET /api/payments/history
  if (pathname === '/api/payments/history' && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { data: rows, error } = await supabase
      .from('payments')
      .select('*, bookings(booking_ref, service_title, service_type)')
      .eq('user_id', auth.user.id)
      .order('created_at', { ascending: false });

    if (error) return res.json({ error: error.message }, 500);

    const payments = (rows || []).map(p => ({
      ...p,
      booking_ref: p.bookings ? p.bookings.booking_ref : null,
      service_title: p.bookings ? p.bookings.service_title : null,
      service_type: p.bookings ? p.bookings.service_type : null,
      payment_details: p.payment_details ? JSON.parse(p.payment_details) : {}
    }));

    return res.json({ success: true, count: payments.length, payments });
  }

  return null;
}

module.exports = { handlePaymentRoutes };
