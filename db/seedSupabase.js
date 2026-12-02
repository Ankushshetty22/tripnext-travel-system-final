// One-Time Supabase Seeder Script for TripNext
// Run: node db/seedSupabase.js (after running supabase_schema.sql in Supabase SQL Editor)
const { getSupabase, hashPassword } = require('./supabase');
const {
  destinationsData,
  recommendationsByDest,
  servicesData,
  buildComprehensiveFlights,
  sampleDays
} = require('./seedData');

async function seedSupabase() {
  const supabase = getSupabase();
  console.log('[Supabase Seed] Checking existing database records...');

  const { count: userCount, error: countErr } = await supabase
    .from('users')
    .select('id', { count: 'exact', head: true });

  if (countErr) {
    console.error('[Supabase Seed] Error connecting to users table. Did you run supabase_schema.sql first?', countErr.message);
    process.exit(1);
  }

  if (userCount && userCount > 0) {
    console.log(`[Supabase Seed] Found ${userCount} existing users. Skipping duplicate seed.`);
    return;
  }

  // 1. Seed Demo Users (Admin + Traveler)
  const adminPass = hashPassword('Admin@123');
  const userPass = hashPassword('User@123');

  const { data: insertedUsers, error: userErr } = await supabase
    .from('users')
    .insert([
      {
        name: 'Chief Administrator',
        email: 'admin@tripnext.com',
        password_hash: adminPass.hash,
        salt: adminPass.salt,
        role: 'admin',
        phone: '+91 98450 12345',
        travel_style: 'Luxury',
        preferred_currency: 'INR',
        bio: 'TripNext Global System & Operations Administrator.',
        status: 'active'
      },
      {
        name: 'Rahul Sharma',
        email: 'user@tripnext.com',
        password_hash: userPass.hash,
        salt: userPass.salt,
        role: 'user',
        phone: '+91 98765 43210',
        travel_style: 'Explorer',
        preferred_currency: 'INR',
        bio: 'Travel enthusiast from Bengaluru exploring heritage cities, coastal getaways, and mountain trails.',
        status: 'active'
      }
    ])
    .select();

  if (userErr) throw new Error('User seed failed: ' + userErr.message);
  const demoUserId = insertedUsers.find(u => u.email === 'user@tripnext.com').id;
  console.log('[Supabase Seed] Inserted demo Admin and Traveler accounts.');

  // 2. Seed 12 Destinations
  const { data: insertedDests, error: destErr } = await supabase
    .from('destinations')
    .insert(destinationsData)
    .select();

  if (destErr) throw new Error('Destinations seed failed: ' + destErr.message);
  const destMap = {};
  insertedDests.forEach(d => { destMap[d.name] = d.id; });
  console.log(`[Supabase Seed] Inserted ${insertedDests.length} destinations.`);

  // 3. Seed Recommendations
  const recRows = [];
  for (const [destName, recs] of Object.entries(recommendationsByDest)) {
    const destId = destMap[destName];
    if (!destId) continue;
    for (const r of recs) {
      recRows.push({
        destination_id: destId,
        title: r.title,
        category: r.category,
        description: r.desc,
        estimated_cost: r.cost,
        rating: r.rating,
        lat: r.lat,
        lng: r.lng,
        image_url: '',
        opening_hours: r.hours
      });
    }
  }
  const { error: recErr } = await supabase.from('recommendations').insert(recRows);
  if (recErr) throw new Error('Recommendations seed failed: ' + recErr.message);
  console.log(`[Supabase Seed] Inserted ${recRows.length} curated recommendations.`);

  // 4. Seed Hotels, Resorts & Services
  const serviceRows = servicesData.map(s => {
    const destId = destMap[s.dest] || destMap[Object.keys(destMap).find(k => k.startsWith(s.dest) || s.dest.startsWith(k))] || null;
    return {
      destination_id: destId,
      service_type: s.type,
      title: s.title,
      provider_name: s.provider,
      description: s.desc,
      price: s.price,
      rating: s.rating,
      badge: s.badge,
      details: s.details
    };
  });
  const { error: srvErr } = await supabase.from('services').insert(serviceRows);
  if (srvErr) throw new Error('Services seed failed: ' + srvErr.message);
  console.log(`[Supabase Seed] Inserted ${serviceRows.length} hotels, resorts & services.`);

  // 5. Seed 288 Comprehensive Flights
  const flights = buildComprehensiveFlights().map(f => {
    const destId = destMap[f.dest] || destMap[Object.keys(destMap).find(k => k.startsWith(f.dest) || f.dest.startsWith(k))] || null;
    return {
      destination_id: destId,
      flight_number: f.flight_number,
      airline: f.airline,
      airline_code: f.airline_code,
      origin_code: f.origin_code,
      origin_city: f.origin_city,
      dest_code: f.dest_code,
      dest_city: f.dest_city,
      departure_time: f.departure_time,
      arrival_time: f.arrival_time,
      duration: f.duration,
      stops: f.stops,
      aircraft: f.aircraft,
      cabin_class: f.cabin_class,
      price: f.price,
      baggage: f.baggage,
      refundable: f.refundable,
      rating: f.rating,
      badge: f.badge
    };
  });

  // Batch insert 100 flights at a time
  for (let i = 0; i < flights.length; i += 100) {
    const chunk = flights.slice(i, i + 100);
    const { error: fltErr } = await supabase.from('flights').insert(chunk);
    if (fltErr) throw new Error('Flight seed failed: ' + fltErr.message);
  }
  console.log(`[Supabase Seed] Inserted ${flights.length} scheduled flights across 72 origin-destination routes.`);

  // 6. Seed Sample Itinerary + Budget Limits + Sample Booking + Expenses + Welcome Emails
  const { data: itinData, error: itinErr } = await supabase
    .from('itineraries')
    .insert({
      user_id: demoUserId,
      title: 'Goa Coastal & Heritage Vacation',
      destination: 'Goa',
      start_date: '2026-12-20',
      end_date: '2026-12-22',
      duration_days: 3,
      budget_limit: 55000.0,
      preferences: JSON.stringify(['Beaches', 'Seafood', 'Water Sports', 'Culture']),
      group_type: 'Solo',
      notes: 'Sample itinerary stored in Supabase PostgreSQL.',
      status: 'Upcoming',
      days_data: JSON.stringify(sampleDays)
    })
    .select()
    .single();

  if (itinErr) throw new Error('Itinerary seed failed: ' + itinErr.message);

  await supabase.from('budget_limits').insert({
    itinerary_id: itinData.id,
    total_limit: 55000.0,
    stay_limit: 24000.0,
    transport_limit: 8000.0,
    food_limit: 14000.0,
    activities_limit: 7000.0,
    other_limit: 2000.0,
    alert_threshold: 80.0
  });

  const { data: bk1 } = await supabase
    .from('bookings')
    .insert({
      booking_ref: 'BK-RST-7821',
      user_id: demoUserId,
      itinerary_id: itinData.id,
      service_type: 'Resort',
      provider_name: 'Lemon Tree Hotels',
      service_title: 'Lemon Tree Amarante Beach Resort (2 Nights)',
      check_in_date: '2026-12-20',
      check_out_date: '2026-12-22',
      guest_count: 1,
      total_price: 11600.0,
      currency: 'INR',
      status: 'Confirmed',
      details: JSON.stringify({ room: 'Deluxe Heritage Room', advancePaid: 3480, balanceDue: 8120, paymentMethod: 'UPI / Scanner', paymentStatus: 'Advance Paid (Balance Due at Check-in)' })
    })
    .select()
    .single();

  await supabase.from('expenses').insert([
    { user_id: demoUserId, itinerary_id: itinData.id, booking_id: bk1 ? bk1.id : null, title: 'Lemon Tree Resort (2 Nights Booking)', category: 'Stay', amount: 11600.0, currency: 'INR', expense_date: '2026-12-20', payment_method: 'UPI / NetBanking', notes: 'Auto-synced booking expense' },
    { user_id: demoUserId, itinerary_id: itinData.id, title: 'Fishermans Wharf Seafood Dinner', category: 'Food', amount: 1800.0, currency: 'INR', expense_date: '2026-12-20', payment_method: 'UPI / NetBanking', notes: 'Goan dinner' },
    { user_id: demoUserId, itinerary_id: itinData.id, title: 'Scuba Diving & Dolphin Cruise', category: 'Activities', amount: 3200.0, currency: 'INR', expense_date: '2026-12-21', payment_method: 'Credit Card', notes: 'Grand Island tour' }
  ]);

  await supabase.from('emails').insert([
    {
      user_id: demoUserId,
      sender: 'support@tripnext.com',
      recipient: 'user@tripnext.com',
      subject: 'Welcome to TripNext (Supabase Cloud Edition)!',
      body_html: '<h3>Welcome to TripNext!</h3><p>Your account <strong>user@tripnext.com</strong> is active and connected to Supabase PostgreSQL.</p>',
      status: 'Delivered',
      email_type: 'Welcome',
      is_read: 0
    }
  ]);

  await supabase.from('system_logs').insert([
    { user_id: demoUserId, action: 'SYSTEM_INIT', details: 'Supabase PostgreSQL database initialized with 12 destinations & 288 flights', ip_address: '127.0.0.1' }
  ]);

  console.log('[Supabase Seed] Completed successfully!');
}

if (require.main === module) {
  seedSupabase().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { seedSupabase };
