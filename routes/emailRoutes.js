// Email Delivery and Inbox Management Routes for TripNext Travel System
// Handles sending emails, real-time inbox delivery, read status, and itinerary sharing
const { db } = require('../db/database');
const { authenticate, logSystemAction } = require('../middleware/auth');

function handleEmailRoutes(req, res, pathname, method, body, query) {
  // 1. GET /api/emails (List all delivered emails for logged-in user)
  if (pathname === '/api/emails' && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const userEmail = auth.user.email;
    const userId = auth.user.id;

    // Retrieve emails where user is recipient or user_id matches
    const emails = db.prepare(`
      SELECT id, user_id, sender, recipient, subject, status, email_type, is_read, created_at,
             substr(body_html, 1, 140) as preview
      FROM emails
      WHERE recipient = ? OR user_id = ?
      ORDER BY created_at DESC
    `).all(userEmail, userId);

    const unreadCount = db.prepare(`
      SELECT COUNT(*) as count
      FROM emails
      WHERE (recipient = ? OR user_id = ?) AND is_read = 0
    `).get(userEmail, userId).count;

    return res.json({
      success: true,
      emails,
      unreadCount,
      recipient: userEmail
    });
  }

  // 2. GET /api/emails/:id (Read single email details & mark as read)
  const getEmailMatch = pathname.match(/^\/api\/emails\/(\d+)$/);
  if (getEmailMatch && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const emailId = parseInt(getEmailMatch[1]);
    const email = db.prepare(`
      SELECT * FROM emails WHERE id = ?
    `).get(emailId);

    if (!email) {
      return res.json({ error: 'Email not found.' }, 404);
    }

    // Check authorization: user must be recipient, sender, or owner
    if (email.recipient !== auth.user.email && email.user_id !== auth.user.id && auth.user.role !== 'admin') {
      return res.json({ error: 'Unauthorized to view this email.' }, 403);
    }

    // Auto mark as read upon opening
    if (email.is_read === 0) {
      db.prepare('UPDATE emails SET is_read = 1 WHERE id = ?').run(emailId);
      email.is_read = 1;
    }

    return res.json({
      success: true,
      email
    });
  }

  // 3. POST /api/emails/send (Send an email - guarantees delivery to recipient inbox)
  if (pathname === '/api/emails/send' && method === 'POST') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { recipient, subject, bodyHtml, emailType } = body;

    if (!recipient || !subject || !bodyHtml) {
      return res.json({ error: 'Missing required email fields (recipient, subject, body).' }, 400);
    }

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(recipient.trim())) {
      return res.json({ error: 'Please enter a valid recipient email address.' }, 400);
    }

    const cleanRecipient = recipient.trim().toLowerCase();
    const sender = auth.user.email || 'user@tripnext.com';

    // Check if recipient is a registered user
    const recipientUser = db.prepare('SELECT id, name, email FROM users WHERE email = ?').get(cleanRecipient);
    const targetUserId = recipientUser ? recipientUser.id : auth.user.id;

    // Wrap body with TripNext email header & footer styling
    const styledBody = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background: #ffffff;">
        <div style="background: linear-gradient(135deg, #2563eb, #1d4ed8); padding: 20px; color: #ffffff; text-align: center;">
          <h2 style="margin: 0; font-size: 22px;">✈️ TripNext Travel System</h2>
          <p style="margin: 4px 0 0 0; opacity: 0.85; font-size: 13px;">Smart Algorithmic Trip & Expense Platform</p>
        </div>
        <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
          ${bodyHtml}
        </div>
        <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px; text-align: center; font-size: 12px; color: #64748b;">
          <p style="margin: 0;">Sent via <strong>TripNext India Platform</strong> (Currency: INR ₹ | Helpline: +91 98450 12345)</p>
          <p style="margin: 4px 0 0 0;">This email was successfully dispatched and delivered to ${cleanRecipient}.</p>
        </div>
      </div>
    `;

    // Insert into database with status 'Delivered'
    const insert = db.prepare(`
      INSERT INTO emails (user_id, sender, recipient, subject, body_html, status, email_type, is_read)
      VALUES (?, ?, ?, ?, ?, 'Delivered', ?, 0)
    `);

    const result = insert.run(
      targetUserId,
      sender,
      cleanRecipient,
      subject.trim(),
      styledBody,
      emailType || 'User Message'
    );

    const emailId = result.lastInsertRowid;

    logSystemAction(
      auth.user.id,
      'EMAIL_SENT',
      `User ${sender} sent email "${subject}" successfully delivered to ${cleanRecipient}`
    );

    return res.json({
      success: true,
      message: `Email successfully sent and delivered to ${cleanRecipient}!`,
      deliveryStatus: 'Delivered',
      emailId,
      deliveredAt: new Date().toISOString()
    }, 201);
  }

  // 4. PUT /api/emails/:id/read (Mark email as read)
  const putReadMatch = pathname.match(/^\/api\/emails\/(\d+)\/read$/);
  if (putReadMatch && method === 'PUT') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const emailId = parseInt(putReadMatch[1]);
    db.prepare('UPDATE emails SET is_read = 1 WHERE id = ?').run(emailId);

    return res.json({ success: true, message: 'Email marked as read.' });
  }

  // 5. DELETE /api/emails/:id (Delete email)
  const deleteEmailMatch = pathname.match(/^\/api\/emails\/(\d+)$/);
  if (deleteEmailMatch && method === 'DELETE') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const emailId = parseInt(deleteEmailMatch[1]);
    db.prepare('DELETE FROM emails WHERE id = ?').run(emailId);

    return res.json({ success: true, message: 'Email deleted from inbox.' });
  }

  // 6. POST /api/emails/share-itinerary (One-click email itinerary to recipient or self)
  if (pathname === '/api/emails/share-itinerary' && method === 'POST') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { itineraryId, recipientEmail, personalNote, itineraryData } = body;

    let itin = null;
    let days = [];

    if (itineraryData && typeof itineraryData === 'object') {
      itin = {
        title: itineraryData.title || `${itineraryData.destination || 'Smart'} Travel Plan`,
        destination: itineraryData.destination || 'Selected Destination',
        start_date: itineraryData.startDate || new Date().toISOString().split('T')[0],
        end_date: itineraryData.endDate || new Date().toISOString().split('T')[0],
        duration_days: itineraryData.days ? itineraryData.days.length : (itineraryData.durationDays || 3),
        budget_limit: parseFloat(itineraryData.budget || itineraryData.budgetLimit || 25000),
        group_type: itineraryData.groupType || 'Explorer'
      };
      days = Array.isArray(itineraryData.days) ? itineraryData.days : [];
    } else if (itineraryId) {
      itin = db.prepare('SELECT * FROM itineraries WHERE id = ?').get(parseInt(itineraryId));
      if (itin) {
        days = itin.days_data ? JSON.parse(itin.days_data) : [];
      }
    }

    if (!itin) {
      // Fallback: fetch most recent itinerary for this user
      itin = db.prepare('SELECT * FROM itineraries WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(auth.user.id);
      if (itin) {
        days = itin.days_data ? JSON.parse(itin.days_data) : [];
      }
    }

    if (!itin) {
      return res.json({ error: 'No active or saved itinerary found to dispatch.' }, 404);
    }

    const targetRecipient = (recipientEmail && recipientEmail.trim()) || auth.user.email;

    let daysHtml = '';
    days.forEach(day => {
      let actRows = '';
      if (Array.isArray(day.activities) && day.activities.length > 0) {
        day.activities.forEach(act => {
          const categoryIcon = {
            Stay: '🏨',
            Food: '🍽️',
            Culture: '🏛️',
            Attraction: '🗼',
            Activity: '⛵',
            Nature: '🌲',
            Shopping: '🛍️'
          }[act.category] || '📍';

          actRows += `
            <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid #e2e8f0;padding:8px 0;font-size:13px;">
              <div style="flex:1;">
                <div style="font-weight:700;color:#0f172a;">
                  ${categoryIcon} <span style="color:#2563eb;">${act.time || ''}</span> • ${act.title || ''}
                </div>
                <div style="color:#64748b;font-size:12px;margin-top:2px;">${act.desc || act.description || ''}</div>
                <div style="color:#94a3b8;font-size:11px;margin-top:2px;">📍 ${act.location || itin.destination}</div>
              </div>
              <span style="color:#059669;font-weight:700;font-size:13px;white-space:nowrap;margin-left:12px;">₹${Number(act.cost || 0).toLocaleString('en-IN')}</span>
            </div>
          `;
        });
      } else {
        actRows = `<p style="margin:4px 0;color:#64748b;font-size:13px;">Scheduled leisure, acclimatization & local exploration.</p>`;
      }

      daysHtml += `
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;border-bottom:1px solid #cbd5e1;padding-bottom:6px;">
            <h4 style="margin:0;color:#1e3a8a;font-size:15px;">Day ${day.day}: ${day.title || day.theme || 'Exploration Plan'}</h4>
            <small style="color:#64748b;font-size:12px;font-weight:600;">${day.date || ''}</small>
          </div>
          ${actRows}
        </div>
      `;
    });

    const noteSection = personalNote ? `<div style="background: #fef3c7; padding: 10px; border-left: 4px solid #f59e0b; margin-bottom: 16px; border-radius: 4px;"><strong>Personal Note from ${auth.user.name}:</strong><br>${personalNote}</div>` : '';

    const emailSubject = `TripNext Travel Plan: ${itin.title} (${itin.destination})`;
    const emailBody = `
      <h3>Hello from TripNext!</h3>
      <p>Here is the detailed travel itinerary for <strong>${itin.title}</strong>.</p>
      ${noteSection}
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
        <tr style="background: #f8fafc;"><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Destination:</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${itin.destination}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Dates:</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${itin.start_date} to ${itin.end_date} (${itin.duration_days} Days)</td></tr>
        <tr style="background: #f8fafc;"><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Total Budget:</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0; color: #047857; font-weight: bold;">₹${itin.budget_limit.toLocaleString('en-IN')} INR</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Travel Group:</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${itin.group_type || 'Solo'}</td></tr>
      </table>
      <h4>Day-by-Day Travel Schedule:</h4>
      ${daysHtml}
      <p style="margin-top: 16px;">You can view and manage live expenses for this trip inside the <a href="http://localhost:3000" style="color: #2563eb;">TripNext Travel Dashboard</a>.</p>
    `;

    // Insert into emails table as Delivered
    const recUser = db.prepare('SELECT id FROM users WHERE email = ?').get(targetRecipient.toLowerCase());
    const targetId = recUser ? recUser.id : auth.user.id;

    const fullStyledBody = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background: #ffffff;">
        <div style="background: linear-gradient(135deg, #2563eb, #1d4ed8); padding: 20px; color: #ffffff; text-align: center;">
          <h2 style="margin: 0; font-size: 22px;">✈️ TripNext Travel Itinerary</h2>
          <p style="margin: 4px 0 0 0; opacity: 0.85; font-size: 13px;">${itin.title} • ₹${itin.budget_limit.toLocaleString('en-IN')} INR</p>
        </div>
        <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
          ${emailBody}
        </div>
        <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px; text-align: center; font-size: 12px; color: #64748b;">
          <p style="margin: 0;">Sent via <strong>TripNext India Platform</strong> (Currency: INR ₹ | Support: +91 98450 12345)</p>
          <p style="margin: 4px 0 0 0;">Successfully delivered to ${targetRecipient}.</p>
        </div>
      </div>
    `;

    const resInsert = db.prepare(`
      INSERT INTO emails (user_id, sender, recipient, subject, body_html, status, email_type, is_read)
      VALUES (?, ?, ?, ?, ?, 'Delivered', 'Itinerary Summary', 0)
    `).run(targetId, auth.user.email, targetRecipient.toLowerCase(), emailSubject, fullStyledBody);

    logSystemAction(auth.user.id, 'ITINERARY_EMAILED', `Emailed itinerary #${itin.id} to ${targetRecipient}`);

    return res.json({
      success: true,
      message: `Itinerary successfully emailed and delivered to ${targetRecipient}!`,
      deliveryStatus: 'Delivered',
      emailId: resInsert.lastInsertRowid
    });
  }

  return false;
}

module.exports = { handleEmailRoutes };
