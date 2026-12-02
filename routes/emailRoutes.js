// Email Delivery and Inbox Management Routes (Supabase Edition)
const { getSupabase } = require('../db/supabase');
const { authenticate, logSystemAction } = require('../middleware/auth');

async function handleEmailRoutes(req, res, pathname, method, body) {
  const supabase = getSupabase();

  // 1. GET /api/emails
  if (pathname === '/api/emails' && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { data: rows, error } = await supabase
      .from('emails')
      .select('id, user_id, sender, recipient, subject, status, email_type, is_read, created_at, body_html')
      .or(`recipient.eq.${auth.user.email},user_id.eq.${auth.user.id}`)
      .order('created_at', { ascending: false });

    if (error) return res.json({ error: error.message }, 500);

    const emails = (rows || []).map(e => ({
      ...e,
      preview: (e.body_html || '').substring(0, 140)
    }));
    const unreadCount = emails.filter(e => e.is_read === 0).length;

    return res.json({ success: true, emails, unreadCount, recipient: auth.user.email });
  }

  // 2. GET /api/emails/:id
  const getEmailMatch = pathname.match(/^\/api\/emails\/(\d+)$/);
  if (getEmailMatch && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const emailId = parseInt(getEmailMatch[1], 10);
    const { data: email } = await supabase.from('emails').select('*').eq('id', emailId).maybeSingle();
    if (!email) return res.json({ error: 'Email not found.' }, 404);

    if (email.recipient !== auth.user.email && email.user_id !== auth.user.id && auth.user.role !== 'admin') {
      return res.json({ error: 'Unauthorized to view this email.' }, 403);
    }

    if (email.is_read === 0) {
      await supabase.from('emails').update({ is_read: 1 }).eq('id', emailId);
      email.is_read = 1;
    }
    return res.json({ success: true, email });
  }

  // 3. POST /api/emails/send
  if (pathname === '/api/emails/send' && method === 'POST') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { recipient, subject, bodyHtml, emailType } = body;
    if (!recipient || !subject || !bodyHtml) {
      return res.json({ error: 'Missing required email fields (recipient, subject, body).' }, 400);
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(recipient.trim())) {
      return res.json({ error: 'Please enter a valid recipient email address.' }, 400);
    }

    const cleanRecipient = recipient.trim().toLowerCase();
    const sender = auth.user.email || 'user@tripnext.com';
    const { data: recipientUser } = await supabase.from('users').select('id').eq('email', cleanRecipient).maybeSingle();
    const targetUserId = recipientUser ? recipientUser.id : auth.user.id;

    const styledBody = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background: #ffffff;">
        <div style="background: linear-gradient(135deg, #2563eb, #1d4ed8); padding: 20px; color: #ffffff; text-align: center;">
          <h2 style="margin: 0; font-size: 22px;">✈️ TripNext Travel System</h2>
        </div>
        <div style="padding: 24px; color: #1e293b; line-height: 1.6;">${bodyHtml}</div>
      </div>
    `;

    const { data: inserted, error } = await supabase
      .from('emails')
      .insert({
        user_id: targetUserId,
        sender,
        recipient: cleanRecipient,
        subject: subject.trim(),
        body_html: styledBody,
        status: 'Delivered',
        email_type: emailType || 'User Message',
        is_read: 0
      })
      .select('id')
      .single();

    if (error) return res.json({ error: error.message }, 500);

    await logSystemAction(auth.user.id, 'EMAIL_SENT', `User ${sender} sent email "${subject}" to ${cleanRecipient}`);
    return res.json({
      success: true,
      message: `Email successfully sent and delivered to ${cleanRecipient}!`,
      deliveryStatus: 'Delivered',
      emailId: inserted.id,
      deliveredAt: new Date().toISOString()
    }, 201);
  }

  // 4. PUT /api/emails/:id/read
  const putReadMatch = pathname.match(/^\/api\/emails\/(\d+)\/read$/);
  if (putReadMatch && method === 'PUT') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    await supabase.from('emails').update({ is_read: 1 }).eq('id', parseInt(putReadMatch[1], 10));
    return res.json({ success: true, message: 'Email marked as read.' });
  }

  // 5. DELETE /api/emails/:id
  if (getEmailMatch && method === 'DELETE') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    await supabase.from('emails').delete().eq('id', parseInt(getEmailMatch[1], 10));
    return res.json({ success: true, message: 'Email deleted from inbox.' });
  }

  // 6. POST /api/emails/share-itinerary
  if (pathname === '/api/emails/share-itinerary' && method === 'POST') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    let { itineraryId, recipientEmail, personalNote, itineraryData } = body;
    let itin = null;
    let days = [];

    if (typeof itineraryData === 'string') {
      try { itineraryData = JSON.parse(itineraryData); } catch (e) {}
    }

    if (itineraryData && typeof itineraryData === 'object') {
      itin = {
        title: itineraryData.title || `${itineraryData.destination || 'Smart'} Travel Plan`,
        destination: itineraryData.destination || 'Bali',
        start_date: itineraryData.startDate || new Date().toISOString().split('T')[0],
        end_date: itineraryData.endDate || new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0],
        duration_days: itineraryData.days && itineraryData.days.length ? itineraryData.days.length : (itineraryData.durationDays || 4),
        budget_limit: parseFloat(itineraryData.budget || itineraryData.budgetLimit || 25000),
        group_type: itineraryData.groupType || 'Explorer'
      };
      days = Array.isArray(itineraryData.days) ? itineraryData.days : [];
    } else if (itineraryId) {
      const { data } = await supabase.from('itineraries').select('*').eq('id', parseInt(itineraryId, 10)).maybeSingle();
      if (data) {
        itin = data;
        days = data.days_data ? JSON.parse(data.days_data) : [];
      }
    }

    if (!itin) {
      const { data } = await supabase.from('itineraries').select('*').eq('user_id', auth.user.id).order('id', { ascending: false }).limit(1).maybeSingle();
      if (data) {
        itin = data;
        days = data.days_data ? JSON.parse(data.days_data) : [];
      }
    }

    if (!itin) {
      itin = {
        title: 'Bali 4-Day Smart Plan',
        destination: 'Bali',
        start_date: new Date().toISOString().split('T')[0],
        end_date: new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0],
        duration_days: 4,
        budget_limit: 25000,
        group_type: 'Explorer'
      };
    }

    const targetRecipient = (recipientEmail && recipientEmail.trim()) || auth.user.email;
    let daysHtml = '';
    days.forEach(day => {
      let actRows = '';
      if (Array.isArray(day.activities)) {
        day.activities.forEach(act => {
          actRows += `<div style="padding:6px 0;border-bottom:1px solid #e2e8f0;"><strong>${act.time} [${act.category}]</strong> • ${act.title} — ₹${Number(act.cost || 0).toLocaleString('en-IN')}</div>`;
        });
      }
      daysHtml += `<div style="background:#f8fafc;padding:12px;margin-bottom:10px;"><h4>Day ${day.day}: ${day.title || ''}</h4>${actRows}</div>`;
    });

    const noteSection = personalNote ? `<div style="background:#fef3c7;padding:10px;border-left:4px solid #f59e0b;margin-bottom:16px;"><strong>Personal Note:</strong> ${personalNote}</div>` : '';
    const emailSubject = `TripNext Travel Plan: ${itin.title} (${itin.destination})`;
    const emailBody = `<h3>Hello from TripNext!</h3><p>Here is the itinerary for <strong>${itin.title}</strong> (${itin.start_date} to ${itin.end_date}).</p>${noteSection}${daysHtml}`;

    const { data: recUser } = await supabase.from('users').select('id').eq('email', targetRecipient.toLowerCase()).maybeSingle();
    const targetId = recUser ? recUser.id : auth.user.id;

    const { data: insEmail } = await supabase
      .from('emails')
      .insert({
        user_id: targetId,
        sender: 'itinerary@tripnext.com',
        recipient: targetRecipient.toLowerCase(),
        subject: emailSubject,
        body_html: emailBody,
        status: 'Delivered',
        email_type: 'Itinerary Share',
        is_read: 0
      })
      .select('id')
      .single();

    await logSystemAction(auth.user.id, 'ITINERARY_EMAILED', `Dispatched itinerary "${itin.title}" to ${targetRecipient}`);
    return res.json({
      success: true,
      message: `Itinerary successfully emailed and delivered to ${targetRecipient}!`,
      deliveryStatus: 'Delivered',
      emailId: insEmail ? insEmail.id : null
    });
  }

  return null;
}

module.exports = { handleEmailRoutes };
