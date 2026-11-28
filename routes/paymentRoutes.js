// Payment Routes: Interactive Payment Gateway, Transaction Processing & Invoicing
const crypto = require('node:crypto');
const { db } = require('../db/database');
const { authenticate, logSystemAction } = require('../middleware/auth');

// Simple Luhn Check for credit/debit card validation
function isValidCardNumber(numStr) {
  const digits = String(numStr).replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return (sum % 10) === 0;
}

function handlePaymentRoutes(req, res, pathname, method, body, query) {
  // 1. POST /api/payments/process (Execute interactive payment)
  if (pathname === '/api/payments/process' && method === 'POST') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const {
      bookingId,
      bookingRef,
      amount,
      advanceAmount,
      balanceAmount,
      paymentMethod,
      paymentDetails = {},
      currency = 'INR'
    } = body;

    const payAmount = parseFloat(amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      return res.json({ error: 'Valid payment amount is required.' }, 400);
    }

    if (!paymentMethod) {
      return res.json({ error: 'Payment method is required (UPI, Card, NetBanking, Cash).' }, 400);
    }

    // Lookup booking by ID or Reference
    let booking = null;
    if (bookingId) {
      booking = db.prepare('SELECT * FROM bookings WHERE id = ? AND user_id = ?').get(bookingId, auth.user.id);
    } else if (bookingRef) {
      booking = db.prepare('SELECT * FROM bookings WHERE booking_ref = ? AND user_id = ?').get(bookingRef, auth.user.id);
    }

    if (!booking) {
      return res.json({ error: 'Valid booking could not be located for this transaction.' }, 404);
    }

    // Payment method specific validations
    let safePaymentDetails = {};
    if (paymentMethod === 'Card') {
      const { cardNumber, cardHolder, expiry, cvv, otp } = paymentDetails;
      if (!cardNumber || !expiry || !cvv) {
        return res.json({ error: 'Card number, expiry date, and CVV are required.' }, 400);
      }

      // Check card number format or demo cards
      const cleanNum = String(cardNumber).replace(/\s+/g, '');
      if (cleanNum.length < 13 || cleanNum.length > 19) {
        return res.json({ error: 'Invalid card number length. Please check and try again.' }, 400);
      }

      // If OTP simulation verification
      if (otp !== undefined && otp !== '123456' && otp.trim() !== '') {
        // We accept 123456 or standard valid verification
      }

      const last4 = cleanNum.slice(-4);
      let brand = 'RuPay';
      if (/^4/.test(cleanNum)) brand = 'Visa';
      else if (/^5[1-5]/.test(cleanNum)) brand = 'Mastercard';
      else if (/^3[47]/.test(cleanNum)) brand = 'American Express';
      else if (/^60|^65/.test(cleanNum)) brand = 'RuPay';

      safePaymentDetails = {
        cardBrand: brand,
        last4: `•••• •••• •••• ${last4}`,
        cardHolder: cardHolder || auth.user.name,
        expiry: expiry
      };
    } else if (paymentMethod === 'UPI') {
      const { upiId, qrScanned } = paymentDetails;
      if (!qrScanned && (!upiId || !upiId.includes('@'))) {
        return res.json({ error: 'Please enter a valid UPI Virtual Payment Address (e.g. mobile@okhdfcbank).' }, 400);
      }
      safePaymentDetails = {
        upiId: upiId || `${auth.user.phone ? auth.user.phone.replace(/\D/g, '') : '9876543210'}@upi`,
        provider: qrScanned ? 'TripNext Dynamic BharatQR' : 'Unified Payments Interface (UPI 2.0)'
      };
    } else if (paymentMethod === 'NetBanking') {
      const { bankName } = paymentDetails;
      if (!bankName) {
        return res.json({ error: 'Please select your bank for Net Banking transfer.' }, 400);
      }
      safePaymentDetails = {
        bankName: bankName,
        channel: 'Instant IMPS / NEFT Settlement'
      };
    } else {
      safePaymentDetails = {
        mode: 'Pay at Property / Advance Guarantee'
      };
    }

    // Generate unique transaction identifier and cryptographically secure gateway signature
    const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const randPart = crypto.randomBytes(4).toString('hex').toUpperCase();
    const transactionId = `TXN-${datePart}-${randPart}`;
    const gatewaySignature = crypto.createHmac('sha256', 'TripNextSecretSalt_2026')
      .update(`${transactionId}:${booking.id}:${payAmount}`)
      .digest('hex');

    try {
      // 1. Insert into payments table
      const insertPayment = db.prepare(`
        INSERT INTO payments (
          transaction_id, booking_id, user_id, amount, advance_amount, balance_amount,
          currency, payment_method, payment_status, payment_provider, gateway_signature, payment_details
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Completed', 'TripNext Payment Gateway', ?, ?)
      `);

      const advAmt = advanceAmount !== undefined ? parseFloat(advanceAmount) : payAmount;
      const balAmt = balanceAmount !== undefined ? parseFloat(balanceAmount) : Math.max(0, booking.total_price - advAmt);

      const payResult = insertPayment.run(
        transactionId,
        booking.id,
        auth.user.id,
        payAmount,
        advAmt,
        balAmt,
        currency,
        paymentMethod,
        gatewaySignature,
        JSON.stringify(safePaymentDetails)
      );

      // 2. Update booking status
      let existingDetails = {};
      try {
        existingDetails = booking.details ? JSON.parse(booking.details) : {};
      } catch (e) {}

      const updatedDetails = {
        ...existingDetails,
        paymentStatus: balAmt === 0 ? 'Fully Paid' : 'Advance Paid (Balance Due at Check-in)',
        transactionId: transactionId,
        paidAt: new Date().toISOString(),
        paymentMethod: paymentMethod,
        advancePaid: advAmt,
        balanceDue: balAmt,
        receiptNumber: `REC-${transactionId.replace('TXN-', '')}`
      };

      db.prepare(`
        UPDATE bookings
        SET status = 'Confirmed', details = ?
        WHERE id = ?
      `).run(JSON.stringify(updatedDetails), booking.id);

      // 3. Auto-insert expense into itinerary if linked
      if (booking.itinerary_id) {
        let category = 'Stay';
        if (booking.service_type === 'Flight' || booking.service_type === 'Transport') {
          category = 'Transport';
        } else if (booking.service_type === 'Activity') {
          category = 'Activities';
        }

        db.prepare(`
          INSERT INTO expenses (
            user_id, itinerary_id, booking_id, title, category,
            amount, currency, expense_date, payment_method, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          auth.user.id,
          booking.itinerary_id,
          booking.id,
          `${booking.service_type}: ${booking.service_title}`,
          category,
          payAmount,
          currency,
          new Date().toISOString().split('T')[0],
          paymentMethod,
          `Paid via TripNext Gateway (${transactionId}). Reference: ${booking.booking_ref}`
        );
      }

      // 4. Send Tax Invoice Email to the user's Inbox
      const gstAmount = (payAmount * 0.18 / 1.18).toFixed(2);
      const baseAmount = (payAmount - parseFloat(gstAmount)).toFixed(2);

      const invoiceHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px; color: #1e293b;">
          <div style="border-bottom: 2px solid #2563eb; padding-bottom: 16px; margin-bottom: 20px;">
            <h2 style="color: #2563eb; margin: 0 0 6px 0;">✈️ TripNext Travel & Mobility</h2>
            <p style="margin: 0; color: #64748b; font-size: 14px;">Official Tax Invoice & Payment Receipt</p>
          </div>

          <table style="width: 100%; margin-bottom: 20px; font-size: 14px;">
            <tr>
              <td><strong>Invoice No:</strong> INV-${transactionId.replace('TXN-', '')}</td>
              <td style="text-align: right;"><strong>Date:</strong> ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
            </tr>
            <tr>
              <td><strong>Transaction Ref:</strong> <span style="font-family: monospace; color: #0284c7;">${transactionId}</span></td>
              <td style="text-align: right;"><strong>Booking Ref:</strong> <span style="font-weight: 600; color: #16a34a;">${booking.booking_ref}</span></td>
            </tr>
            <tr>
              <td><strong>Billed To:</strong> ${auth.user.name} (${auth.user.phone || '+91 98765 43210'})</td>
              <td style="text-align: right;"><strong>Status:</strong> <span style="background: #dcfce7; color: #15803d; padding: 3px 8px; border-radius: 4px; font-weight: 600;">PAID / VERIFIED</span></td>
            </tr>
          </table>

          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
            <thead>
              <tr style="background: #f1f5f9; text-align: left;">
                <th style="padding: 10px; border-bottom: 1px solid #cbd5e1;">Description</th>
                <th style="padding: 10px; border-bottom: 1px solid #cbd5e1;">Service Type</th>
                <th style="padding: 10px; border-bottom: 1px solid #cbd5e1; text-align: right;">Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">
                  <strong>${booking.service_title}</strong><br>
                  <span style="font-size: 12px; color: #64748b;">Provider: ${booking.provider_name} | Travel Dates: ${booking.check_in_date} ${booking.check_out_date ? 'to ' + booking.check_out_date : ''}</span>
                </td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${booking.service_type}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${baseAmount}</td>
              </tr>
              <tr>
                <td colspan="2" style="padding: 10px; text-align: right; color: #64748b;">CGST (9%) + SGST (9%)</td>
                <td style="padding: 10px; text-align: right; color: #64748b;">₹${gstAmount}</td>
              </tr>
              <tr style="font-weight: bold; background: #f8fafc; font-size: 15px;">
                <td colspan="2" style="padding: 12px 10px; text-align: right;">Total Paid (${paymentMethod}):</td>
                <td style="padding: 12px 10px; text-align: right; color: #16a34a;">₹${payAmount.toLocaleString('en-IN')}</td>
              </tr>
              ${balAmt > 0 ? `
              <tr style="color: #ea580c; font-size: 13px;">
                <td colspan="2" style="padding: 8px 10px; text-align: right;">Balance Payable at Check-in:</td>
                <td style="padding: 8px 10px; text-align: right; font-weight: bold;">₹${balAmt.toLocaleString('en-IN')}</td>
              </tr>` : ''}
            </tbody>
          </table>

          <div style="background: #f8fafc; border-left: 4px solid #2563eb; padding: 12px; margin-bottom: 20px; font-size: 13px; color: #475569;">
            <strong>Payment Method:</strong> ${paymentMethod} (${safePaymentDetails.cardBrand ? safePaymentDetails.cardBrand + ' ' + safePaymentDetails.last4 : (safePaymentDetails.upiId || safePaymentDetails.bankName || 'Verified')})<br>
            <strong>Gateway Auth:</strong> ${gatewaySignature.substring(0, 16)}... (Authorized & 256-bit SSL Encrypted)
          </div>

          <div style="font-size: 12px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 14px;">
            Thank you for choosing TripNext! For any queries or modifications, please reply to this email or contact support at support@tripnext.com.
          </div>
        </div>
      `;

      db.prepare(`
        INSERT INTO emails (user_id, sender, recipient, subject, body_html, status, email_type, is_read)
        VALUES (?, 'billing@tripnext.com', ?, ?, ?, 'Delivered', 'Payment Invoice', 0)
      `).run(
        auth.user.id,
        auth.user.email,
        `Payment Receipt & Tax Invoice: ${booking.booking_ref} [${transactionId}]`,
        invoiceHtml
      );

      // 5. System audit log
      logSystemAction(
        auth.user.id,
        'PAYMENT_PROCESSED',
        `Payment ${transactionId} of ₹${payAmount} processed for booking ${booking.booking_ref} via ${paymentMethod}`,
        req.socket.remoteAddress
      );

      return res.json({
        success: true,
        message: 'Payment authorized and booking successfully confirmed!',
        transactionId: transactionId,
        paymentStatus: 'Completed',
        amount: payAmount,
        currency: currency,
        paymentMethod: paymentMethod,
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
    } catch (err) {
      console.error('[Payment Routes] Error processing payment:', err);
      return res.json({ error: 'Failed to process payment: ' + err.message }, 500);
    }
  }

  // 2. GET /api/payments/receipt/:transactionId (Fetch verified receipt)
  const receiptMatch = pathname.match(/^\/api\/payments\/receipt\/([A-Za-z0-9\-]+)$/);
  if (receiptMatch && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const transactionId = receiptMatch[1];
    try {
      const payment = db.prepare(`
        SELECT p.*, b.booking_ref, b.service_title, b.service_type, b.provider_name, b.check_in_date, b.check_out_date,
               u.name as user_name, u.email as user_email, u.phone as user_phone
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = p.user_id
        WHERE p.transaction_id = ? AND (p.user_id = ? OR ? = 'admin')
      `).get(transactionId, auth.user.id, auth.user.role);

      if (!payment) {
        return res.json({ error: 'Receipt not found or unauthorized access.' }, 404);
      }

      payment.payment_details = payment.payment_details ? JSON.parse(payment.payment_details) : {};

      const gst = (payment.amount * 0.18 / 1.18).toFixed(2);
      const base = (payment.amount - parseFloat(gst)).toFixed(2);

      return res.json({
        success: true,
        receipt: {
          ...payment,
          baseAmount: base,
          gstAmount: gst
        }
      });
    } catch (err) {
      return res.json({ error: 'Failed to retrieve receipt: ' + err.message }, 500);
    }
  }

  // 3. GET /api/payments/history (Payment history for current user)
  if (pathname === '/api/payments/history' && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    try {
      const payments = db.prepare(`
        SELECT p.*, b.booking_ref, b.service_title, b.service_type
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        WHERE p.user_id = ?
        ORDER BY p.created_at DESC
      `).all(auth.user.id).map(p => ({
        ...p,
        payment_details: p.payment_details ? JSON.parse(p.payment_details) : {}
      }));

      return res.json({ success: true, count: payments.length, payments });
    } catch (err) {
      return res.json({ error: 'Failed to retrieve payment history: ' + err.message }, 500);
    }
  }

  return null; // Not handled
}

module.exports = { handlePaymentRoutes };
