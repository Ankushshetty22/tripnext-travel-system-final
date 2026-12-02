// Itinerary Management Routes (Supabase Edition)
const { getSupabase } = require('../db/supabase');
const { authenticate, logSystemAction } = require('../middleware/auth');
const { validateTripPlanning, sanitizeString } = require('../middleware/validator');

function buildSmartChecklistForDestination(destination = '') {
  const d = destination.toLowerCase();
  const base = [
    { id: 'doc-1', category: 'Documents', label: 'Confirmed Flight / Hotel E-Vouchers (TripNext)', packed: true },
    { id: 'doc-2', category: 'Documents', label: 'Government Photo ID (Aadhaar / PAN / Driver License)', packed: false },
    { id: 'tech-1', category: 'Tech & Pay', label: 'UPI / RuPay / Visa Card & Power Bank (10,000mAh+)', packed: false },
    { id: 'med-1', category: 'Health', label: 'Personal First-Aid Kit & Motion Sickness Tablets', packed: false }
  ];

  const isInternational = ['paris', 'tokyo', 'bali', 'dubai', 'santorini', 'swiss'].some(k => d.includes(k));
  const isCold = ['manali', 'ladakh', 'swiss', 'alps', 'himalaya'].some(k => d.includes(k));
  const isBeach = ['goa', 'bali', 'santorini', 'kerala'].some(k => d.includes(k));

  if (isInternational) {
    base.unshift(
      { id: 'intl-1', category: 'Documents', label: 'Valid Passport (6+ Months Validity) & E-Visa Copy', packed: false },
      { id: 'intl-2', category: 'Tech & Pay', label: 'Zero-Forex Travel Card / Local Currency Notes & Universal Adapter', packed: false }
    );
  }
  if (isCold) {
    base.push(
      { id: 'cold-1', category: 'Apparel', label: 'Thermal Innerwear, Windproof Jacket & Woollen Gloves', packed: false },
      { id: 'cold-2', category: 'Health', label: 'High-Altitude Lip Balm, Moisturizer & Waterproof Trekking Shoes', packed: false }
    );
  } else if (isBeach) {
    base.push(
      { id: 'beach-1', category: 'Apparel', label: 'Breathable Cotton Outfits, Swimwear & Flip-Flops', packed: false },
      { id: 'beach-2', category: 'Health', label: 'SPF 50+ Sunscreen, UV Sunglasses & Waterproof Phone Pouch', packed: false }
    );
  } else {
    base.push(
      { id: 'city-1', category: 'Apparel', label: 'Comfortable Walking Sneakers & Heritage Temple Modest Wear', packed: false },
      { id: 'city-2', category: 'Tech & Pay', label: 'Daypack / Crossbody Bag & Reusable Water Bottle', packed: false }
    );
  }
  return base;
}

async function generateSmartItinerary(supabase, destination, startDate, endDate, budget, preferences = [], groupType = 'Solo') {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const duration = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

  let { data: destRecord } = await supabase
    .from('destinations')
    .select('*')
    .ilike('name', `%${destination}%`)
    .limit(1)
    .maybeSingle();

  if (!destRecord) {
    const { data: firstDest } = await supabase.from('destinations').select('*').limit(1).maybeSingle();
    destRecord = firstDest;
  }

  let recs = [];
  if (destRecord) {
    const { data: recRows } = await supabase
      .from('recommendations')
      .select('*')
      .eq('destination_id', destRecord.id);
    recs = recRows || [];
  }

  const defaultAttractions = [
    { title: `${destination} Historic Heritage Center & Grand Plaza`, category: 'Culture', cost: 150, desc: 'Stroll through historic heritage architecture, vibrant squares, and regional artisan markets.' },
    { title: `${destination} Panoramic Viewpoint & Scenic Vista`, category: 'Attraction', cost: 350, desc: 'Ascend to the highest viewpoint for breathtaking 360-degree panoramic sights.' },
    { title: `Authentic Regional Cuisine & Local Food Trail`, category: 'Food', cost: 750, desc: 'Taste signature regional delicacies, traditional sweets, and freshly prepared local dishes.' },
    { title: `${destination} Museum & Art Gallery Exploration`, category: 'Culture', cost: 250, desc: 'Explore centuries of regional history, artifacts, and cultural traditions.' },
    { title: `Botanical Gardens & Nature Walk`, category: 'Nature', cost: 100, desc: 'Peaceful walk through lush flora, lakes, and shaded pathways.' },
    { title: `Evening Cultural Show / River Cruise`, category: 'Activity', cost: 1200, desc: 'Charming evening lights, folk music, and traditional storytelling performances.' },
    { title: `Artisan Bazaar & Souvenir Shopping`, category: 'Shopping', cost: 1500, desc: 'Discover handmade handicrafts, traditional textiles, and memorable local gifts.' }
  ];

  const pool = recs.length > 0 ? recs.map(r => ({
    title: r.title,
    category: r.category,
    cost: r.estimated_cost,
    desc: r.description,
    lat: r.lat,
    lng: r.lng
  })) : defaultAttractions;

  const days = [];
  const dailyBudget = Math.round(budget / duration);

  for (let i = 0; i < duration; i++) {
    const dayDate = new Date(start);
    dayDate.setDate(dayDate.getDate() + i);
    const dateFormatted = dayDate.toISOString().split('T')[0];

    const morningItem = pool[i % pool.length] || defaultAttractions[0];
    const afternoonItem = pool[(i + 2) % pool.length] || defaultAttractions[1];
    const eveningItem = pool[(i + 4) % pool.length] || defaultAttractions[2];

    const dayActivities = [
      {
        time: '09:00 AM',
        title: morningItem.title,
        category: morningItem.category || 'Culture',
        cost: Math.min(morningItem.cost || 350, Math.max(100, Math.round(dailyBudget * 0.25))),
        location: `${destination} Central`,
        desc: morningItem.desc,
        lat: morningItem.lat,
        lng: morningItem.lng
      },
      {
        time: '01:30 PM',
        title: afternoonItem.title,
        category: afternoonItem.category || 'Attraction',
        cost: Math.min(afternoonItem.cost || 450, Math.max(150, Math.round(dailyBudget * 0.30))),
        location: `${destination} Arts Quarter`,
        desc: afternoonItem.desc,
        lat: afternoonItem.lat,
        lng: afternoonItem.lng
      },
      {
        time: '06:30 PM',
        title: eveningItem.title,
        category: eveningItem.category || 'Food',
        cost: Math.min(eveningItem.cost || 750, Math.max(250, Math.round(dailyBudget * 0.35))),
        location: `${destination} Waterfront / Downtown`,
        desc: eveningItem.desc,
        lat: eveningItem.lat,
        lng: eveningItem.lng
      }
    ];

    days.push({
      day: i + 1,
      date: dateFormatted,
      title: `Day ${i + 1}: Discovering ${morningItem.title.split(' ')[0]} & Culture`,
      activities: dayActivities
    });
  }

  return {
    destination: destRecord ? destRecord.name : destination,
    duration,
    startDate,
    endDate,
    budget,
    dailyBudget,
    groupType,
    preferences,
    days
  };
}

async function handleItineraryRoutes(req, res, pathname, method, body) {
  const supabase = getSupabase();

  // 1. POST /api/itineraries/generate
  if (pathname === '/api/itineraries/generate' && method === 'POST') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const validation = validateTripPlanning(body);
    if (!validation.valid) {
      return res.json({ error: validation.errors.join(' ') }, 400);
    }

    const { destination, startDate, endDate, budget, preferences, groupType } = body;
    const generated = await generateSmartItinerary(
      supabase,
      destination.trim(),
      startDate,
      endDate,
      parseFloat(budget),
      preferences || [],
      groupType || 'Solo'
    );

    try {
      const title = `${generated.destination} ${generated.duration}-Day Smart Plan`;
      const { data: inserted } = await supabase
        .from('itineraries')
        .insert({
          user_id: auth.user.id,
          title,
          destination: generated.destination,
          start_date: generated.startDate,
          end_date: generated.endDate,
          duration_days: generated.duration || 4,
          budget_limit: generated.budget,
          preferences: JSON.stringify(generated.preferences || []),
          group_type: generated.groupType,
          notes: `Generated smart plan for ${generated.destination}.`,
          days_data: JSON.stringify(generated.days)
        })
        .select('id')
        .single();

      if (inserted) {
        generated.id = inserted.id;
        generated.title = title;
      }
    } catch (dbErr) {
      console.warn('Could not auto-insert generated itinerary:', dbErr.message);
    }

    return res.json({
      success: true,
      message: 'Itinerary generated successfully based on your preferences!',
      itinerary: generated
    });
  }

  // 2. GET /api/itineraries
  if (pathname === '/api/itineraries' && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { data: itineraries, error } = await supabase
      .from('itineraries')
      .select('*')
      .eq('user_id', auth.user.id)
      .order('created_at', { ascending: false });

    if (error) return res.json({ error: error.message }, 500);

    const [{ data: expRows }, { data: bkRows }] = await Promise.all([
      supabase.from('expenses').select('itinerary_id, amount').eq('user_id', auth.user.id),
      supabase.from('bookings').select('itinerary_id').eq('user_id', auth.user.id)
    ]);

    const expByItin = {};
    (expRows || []).forEach(e => {
      expByItin[e.itinerary_id] = (expByItin[e.itinerary_id] || 0) + Number(e.amount || 0);
    });
    const bkByItin = {};
    (bkRows || []).forEach(b => {
      if (b.itinerary_id) bkByItin[b.itinerary_id] = (bkByItin[b.itinerary_id] || 0) + 1;
    });

    const parsed = (itineraries || []).map(item => ({
      ...item,
      total_expenses_recorded: expByItin[item.id] || 0,
      total_bookings_count: bkByItin[item.id] || 0,
      preferences: item.preferences ? JSON.parse(item.preferences) : [],
      days_data: item.days_data ? JSON.parse(item.days_data) : []
    }));

    return res.json({ success: true, itineraries: parsed });
  }

  // 3. POST /api/itineraries
  if (pathname === '/api/itineraries' && method === 'POST') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { title, destination, startDate, endDate, budgetLimit, preferences, groupType, notes, daysData } = body;
    if (!title || !destination || !startDate || !endDate || !daysData) {
      return res.json({ error: 'Missing required itinerary fields (title, destination, dates, days).' }, 400);
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const duration = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    const tot = parseFloat(budgetLimit) || 50000;

    const { data: inserted, error } = await supabase
      .from('itineraries')
      .insert({
        user_id: auth.user.id,
        title: sanitizeString(title),
        destination: sanitizeString(destination),
        start_date: startDate,
        end_date: endDate,
        duration_days: duration,
        budget_limit: tot,
        preferences: JSON.stringify(preferences || []),
        group_type: groupType || 'Solo',
        notes: notes ? sanitizeString(notes) : '',
        status: 'Upcoming',
        days_data: typeof daysData === 'string' ? daysData : JSON.stringify(daysData)
      })
      .select('id')
      .single();

    if (error) return res.json({ error: error.message }, 500);

    await supabase.from('budget_limits').upsert({
      itinerary_id: inserted.id,
      total_limit: tot,
      stay_limit: tot * 0.45,
      transport_limit: tot * 0.20,
      food_limit: tot * 0.20,
      activities_limit: tot * 0.10,
      other_limit: tot * 0.05,
      alert_threshold: 80.0
    }, { onConflict: 'itinerary_id' });

    await logSystemAction(auth.user.id, 'ITINERARY_CREATED', `Saved itinerary "${title}" for destination ${destination}`);
    return res.json({ success: true, message: 'Itinerary saved successfully to your travel dashboard.', itineraryId: inserted.id }, 201);
  }

  const getMatch = pathname.match(/^\/api\/itineraries\/(\d+)$/);
  // 4. GET /api/itineraries/:id
  if (getMatch && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(getMatch[1], 10);
    const { data: item } = await supabase
      .from('itineraries')
      .select('*')
      .eq('id', itineraryId)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!item) return res.json({ error: 'Itinerary not found.' }, 404);

    const [{ data: budget }, { data: expenses }, { data: bookings }] = await Promise.all([
      supabase.from('budget_limits').select('*').eq('itinerary_id', itineraryId).maybeSingle(),
      supabase.from('expenses').select('*').eq('itinerary_id', itineraryId).order('expense_date', { ascending: true }),
      supabase.from('bookings').select('*').eq('itinerary_id', itineraryId).order('check_in_date', { ascending: true })
    ]);

    return res.json({
      success: true,
      itinerary: {
        ...item,
        preferences: item.preferences ? JSON.parse(item.preferences) : [],
        days_data: item.days_data ? JSON.parse(item.days_data) : [],
        budgetLimitDetails: budget || null,
        expenses: expenses || [],
        bookings: bookings || []
      }
    });
  }

  // 5. PUT /api/itineraries/:id
  if (getMatch && method === 'PUT') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(getMatch[1], 10);
    const { data: existing } = await supabase
      .from('itineraries')
      .select('id')
      .eq('id', itineraryId)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!existing) return res.json({ error: 'Itinerary not found or unauthorized.' }, 404);

    const { title, budgetLimit, status, notes, daysData } = body;
    const updates = { updated_at: new Date().toISOString() };
    if (title) updates.title = sanitizeString(title);
    if (budgetLimit) updates.budget_limit = parseFloat(budgetLimit);
    if (status) updates.status = status;
    if (notes !== undefined) updates.notes = sanitizeString(notes);
    if (daysData) updates.days_data = typeof daysData === 'string' ? daysData : JSON.stringify(daysData);

    await supabase.from('itineraries').update(updates).eq('id', itineraryId).eq('user_id', auth.user.id);
    if (budgetLimit) {
      await supabase.from('budget_limits').update({ total_limit: parseFloat(budgetLimit) }).eq('itinerary_id', itineraryId);
    }

    await logSystemAction(auth.user.id, 'ITINERARY_UPDATED', `Updated itinerary id: ${itineraryId}`);
    return res.json({ success: true, message: 'Itinerary updated successfully.' });
  }

  // 6. DELETE /api/itineraries/:id
  if (getMatch && method === 'DELETE') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(getMatch[1], 10);
    const { data: existing } = await supabase
      .from('itineraries')
      .select('id, title')
      .eq('id', itineraryId)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!existing) return res.json({ error: 'Itinerary not found or unauthorized.' }, 404);

    await supabase.from('itineraries').delete().eq('id', itineraryId);
    await logSystemAction(auth.user.id, 'ITINERARY_DELETED', `Deleted itinerary "${existing.title}" (ID: ${itineraryId})`);
    return res.json({ success: true, message: 'Itinerary deleted successfully.' });
  }

  // 7. GET & PUT /api/itineraries/:id/checklist
  const checklistMatch = pathname.match(/^\/api\/itineraries\/(\d+)\/checklist$/);
  if (checklistMatch && method === 'GET') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(checklistMatch[1], 10);
    const { data: itin } = await supabase
      .from('itineraries')
      .select('id, destination, checklist_data')
      .eq('id', itineraryId)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!itin) return res.json({ error: 'Itinerary not found.' }, 404);

    let items = [];
    if (itin.checklist_data) {
      try { items = JSON.parse(itin.checklist_data); } catch (e) {}
    }
    if (!Array.isArray(items) || items.length === 0) {
      items = buildSmartChecklistForDestination(itin.destination);
      await supabase.from('itineraries').update({ checklist_data: JSON.stringify(items) }).eq('id', itineraryId);
    }

    return res.json({ success: true, itineraryId, destination: itin.destination, checklist: items });
  }

  if (checklistMatch && method === 'PUT') {
    const auth = await authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(checklistMatch[1], 10);
    const { data: itin } = await supabase
      .from('itineraries')
      .select('id')
      .eq('id', itineraryId)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!itin) return res.json({ error: 'Itinerary not found.' }, 404);

    const checklist = Array.isArray(body.checklist) ? body.checklist : [];
    await supabase
      .from('itineraries')
      .update({ checklist_data: JSON.stringify(checklist), updated_at: new Date().toISOString() })
      .eq('id', itineraryId);

    return res.json({ success: true, message: 'Checklist saved!', checklist });
  }

  return null;
}

module.exports = { handleItineraryRoutes, buildSmartChecklistForDestination };
