// Itinerary Management Routes
// Plan trip, Generate Itinerary, View day-wise, Manage itineraries (save, edit, delete, store in DB)
const { db } = require('../db/database');
const { authenticate, logSystemAction } = require('../middleware/auth');
const { validateTripPlanning, sanitizeString } = require('../middleware/validator');

// Algorithmic Itinerary Generator
function generateSmartItinerary(destination, startDate, endDate, budget, preferences = [], groupType = 'Solo') {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const duration = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

  // Retrieve destination info and recommendations
  const destRecord = db.prepare('SELECT * FROM destinations WHERE name LIKE ?').get(`%${destination}%`) 
    || db.prepare('SELECT * FROM destinations LIMIT 1').get();

  let recs = [];
  if (destRecord) {
    recs = db.prepare('SELECT * FROM recommendations WHERE destination_id = ?').all(destRecord.id);
  }

  // Fallback attractions if not enough in DB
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
        desc: morningItem.desc || morningItem.description,
        lat: morningItem.lat,
        lng: morningItem.lng
      },
      {
        time: '01:30 PM',
        title: `Regional Specialty Lunch & ${afternoonItem.title}`,
        category: afternoonItem.category || 'Food',
        cost: Math.min(afternoonItem.cost || 650, Math.max(150, Math.round(dailyBudget * 0.35))),
        location: `${destination} Arts Quarter`,
        desc: afternoonItem.desc || afternoonItem.description,
        lat: afternoonItem.lat,
        lng: afternoonItem.lng
      },
      {
        time: '06:30 PM',
        title: eveningItem.title,
        category: eveningItem.category || 'Activity',
        cost: Math.min(eveningItem.cost || 900, Math.max(200, Math.round(dailyBudget * 0.35))),
        location: `${destination} Waterfront / Downtown`,
        desc: eveningItem.desc || eveningItem.description,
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

function handleItineraryRoutes(req, res, pathname, method, body, query) {
  // 1. POST /api/itineraries/generate (Plan trip -> Generate Itinerary)
  if (pathname === '/api/itineraries/generate' && method === 'POST') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const validation = validateTripPlanning(body);
    if (!validation.valid) {
      return res.json({ error: validation.errors.join(' ') }, 400);
    }

    const { destination, startDate, endDate, budget, preferences, groupType } = body;
    const generated = generateSmartItinerary(
      destination.trim(),
      startDate,
      endDate,
      parseFloat(budget),
      preferences || [],
      groupType || 'Solo'
    );

    return res.json({
      success: true,
      message: 'Itinerary generated successfully based on your preferences!',
      itinerary: generated
    });
  }

  // 2. GET /api/itineraries (List saved itineraries for user)
  if (pathname === '/api/itineraries' && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraries = db.prepare(`
      SELECT 
        i.*,
        COALESCE(SUM(e.amount), 0) as total_expenses_recorded,
        COUNT(b.id) as total_bookings_count
      FROM itineraries i
      LEFT JOIN expenses e ON e.itinerary_id = i.id
      LEFT JOIN bookings b ON b.itinerary_id = i.id
      WHERE i.user_id = ?
      GROUP BY i.id
      ORDER BY i.created_at DESC
    `).all(auth.user.id);

    const parsed = itineraries.map(item => ({
      ...item,
      preferences: item.preferences ? JSON.parse(item.preferences) : [],
      days_data: item.days_data ? JSON.parse(item.days_data) : []
    }));

    return res.json({
      success: true,
      itineraries: parsed
    });
  }

  // 3. POST /api/itineraries (Store Itinerary in Database)
  if (pathname === '/api/itineraries' && method === 'POST') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const { title, destination, startDate, endDate, budgetLimit, preferences, groupType, notes, daysData } = body;

    if (!title || !destination || !startDate || !endDate || !daysData) {
      return res.json({ error: 'Missing required itinerary fields (title, destination, dates, days).' }, 400);
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const duration = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

    const insert = db.prepare(`
      INSERT INTO itineraries (user_id, title, destination, start_date, end_date, duration_days, budget_limit, preferences, group_type, notes, status, days_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Upcoming', ?)
    `);

    const result = insert.run(
      auth.user.id,
      sanitizeString(title),
      sanitizeString(destination),
      startDate,
      endDate,
      duration,
      parseFloat(budgetLimit) || 50000,
      JSON.stringify(preferences || []),
      groupType || 'Solo',
      notes ? sanitizeString(notes) : '',
      typeof daysData === 'string' ? daysData : JSON.stringify(daysData)
    );

    const itineraryId = result.lastInsertRowid;

    // Automatically create default budget limit record
    const tot = parseFloat(budgetLimit) || 50000;
    db.prepare(`
      INSERT OR REPLACE INTO budget_limits (itinerary_id, total_limit, stay_limit, transport_limit, food_limit, activities_limit, other_limit, alert_threshold)
      VALUES (?, ?, ?, ?, ?, ?, ?, 80.0)
    `).run(itineraryId, tot, tot * 0.45, tot * 0.20, tot * 0.20, tot * 0.10, tot * 0.05);

    logSystemAction(auth.user.id, 'ITINERARY_CREATED', `Saved itinerary "${title}" for destination ${destination}`);

    return res.json({
      success: true,
      message: 'Itinerary saved successfully to your travel dashboard.',
      itineraryId
    }, 201);
  }

  // 4. GET /api/itineraries/:id (View Itinerary day-wise)
  const getMatch = pathname.match(/^\/api\/itineraries\/(\d+)$/);
  if (getMatch && method === 'GET') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(getMatch[1]);
    const item = db.prepare('SELECT * FROM itineraries WHERE id = ? AND user_id = ?').get(itineraryId, auth.user.id);

    if (!item) {
      return res.json({ error: 'Itinerary not found.' }, 404);
    }

    const budget = db.prepare('SELECT * FROM budget_limits WHERE itinerary_id = ?').get(itineraryId);
    const expenses = db.prepare('SELECT * FROM expenses WHERE itinerary_id = ? ORDER BY expense_date ASC').all(itineraryId);
    const bookings = db.prepare('SELECT * FROM bookings WHERE itinerary_id = ? ORDER BY check_in_date ASC').all(itineraryId);

    return res.json({
      success: true,
      itinerary: {
        ...item,
        preferences: item.preferences ? JSON.parse(item.preferences) : [],
        days_data: item.days_data ? JSON.parse(item.days_data) : [],
        budgetLimitDetails: budget || null,
        expenses,
        bookings
      }
    });
  }

  // 5. PUT /api/itineraries/:id (Edit Itinerary)
  if (getMatch && method === 'PUT') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(getMatch[1]);
    const existing = db.prepare('SELECT id FROM itineraries WHERE id = ? AND user_id = ?').get(itineraryId, auth.user.id);
    if (!existing) {
      return res.json({ error: 'Itinerary not found or unauthorized.' }, 404);
    }

    const { title, budgetLimit, status, notes, daysData } = body;

    db.prepare(`
      UPDATE itineraries 
      SET title = COALESCE(?, title),
          budget_limit = COALESCE(?, budget_limit),
          status = COALESCE(?, status),
          notes = COALESCE(?, notes),
          days_data = COALESCE(?, days_data),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND user_id = ?
    `).run(
      title ? sanitizeString(title) : null,
      budgetLimit ? parseFloat(budgetLimit) : null,
      status || null,
      notes ? sanitizeString(notes) : null,
      daysData ? (typeof daysData === 'string' ? daysData : JSON.stringify(daysData)) : null,
      itineraryId,
      auth.user.id
    );

    if (budgetLimit) {
      db.prepare('UPDATE budget_limits SET total_limit = ? WHERE itinerary_id = ?').run(parseFloat(budgetLimit), itineraryId);
    }

    logSystemAction(auth.user.id, 'ITINERARY_UPDATED', `Updated itinerary id: ${itineraryId}`);

    return res.json({
      success: true,
      message: 'Itinerary updated successfully.'
    });
  }

  // 6. DELETE /api/itineraries/:id (Delete Itinerary)
  if (getMatch && method === 'DELETE') {
    const auth = authenticate(req);
    if (auth.error) return res.json({ error: auth.error }, auth.status);

    const itineraryId = parseInt(getMatch[1]);
    const existing = db.prepare('SELECT id, title FROM itineraries WHERE id = ? AND user_id = ?').get(itineraryId, auth.user.id);
    if (!existing) {
      return res.json({ error: 'Itinerary not found or unauthorized.' }, 404);
    }

    db.prepare('DELETE FROM itineraries WHERE id = ?').run(itineraryId);
    logSystemAction(auth.user.id, 'ITINERARY_DELETED', `Deleted itinerary "${existing.title}" (ID: ${itineraryId})`);

    return res.json({
      success: true,
      message: 'Itinerary deleted successfully.'
    });
  }

  return null;
}

module.exports = { handleItineraryRoutes };
