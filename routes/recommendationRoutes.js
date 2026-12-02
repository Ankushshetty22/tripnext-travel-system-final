// Travel Recommendations & Map Routes (Supabase Edition)
const { getSupabase } = require('../db/supabase');

async function handleRecommendationRoutes(req, res, pathname, method, body, query) {
  const supabase = getSupabase();

  // 1. GET /api/destinations
  if (pathname === '/api/destinations' && method === 'GET') {
    const { data: list, error } = await supabase
      .from('destinations')
      .select('*')
      .order('name', { ascending: true });

    if (error) return res.json({ error: error.message }, 500);
    const destinations = (list || []).map(d => ({
      ...d,
      tags: d.tags ? JSON.parse(d.tags) : []
    }));
    return res.json({ success: true, destinations });
  }

  // 2. GET /api/destinations/:id
  const destMatch = pathname.match(/^\/api\/destinations\/(\d+)$/);
  if (destMatch && method === 'GET') {
    const id = parseInt(destMatch[1], 10);
    const { data: destination } = await supabase.from('destinations').select('*').eq('id', id).maybeSingle();
    if (!destination) return res.json({ error: 'Destination not found.' }, 404);

    const { data: recommendations } = await supabase
      .from('recommendations')
      .select('*')
      .eq('destination_id', id);

    return res.json({
      success: true,
      destination: {
        ...destination,
        tags: destination.tags ? JSON.parse(destination.tags) : [],
        recommendations: recommendations || []
      }
    });
  }

  // 3. GET /api/recommendations
  if (pathname === '/api/recommendations' && method === 'GET') {
    const destParam = query.destination || query.dest;
    let recs = [];

    if (destParam) {
      const { data: dest } = await supabase
        .from('destinations')
        .select('id, name')
        .ilike('name', `%${destParam}%`)
        .limit(1)
        .maybeSingle();

      if (dest) {
        const { data } = await supabase
          .from('recommendations')
          .select('*')
          .eq('destination_id', dest.id)
          .order('rating', { ascending: false });
        recs = (data || []).map(r => ({ ...r, destination_name: dest.name }));
      }
    } else {
      const { data } = await supabase
        .from('recommendations')
        .select('*, destinations(name)')
        .order('rating', { ascending: false })
        .limit(30);
      recs = (data || []).map(r => ({
        ...r,
        destination_name: r.destinations ? r.destinations.name : ''
      }));
    }

    return res.json({ success: true, recommendations: recs });
  }

  // 4. GET /api/recommendations/routes/:destination
  const routeMatch = pathname.match(/^\/api\/recommendations\/routes\/([^/]+)$/);
  if (routeMatch && method === 'GET') {
    const destName = decodeURIComponent(routeMatch[1]);
    const { data: dest } = await supabase
      .from('destinations')
      .select('*')
      .ilike('name', `%${destName}%`)
      .limit(1)
      .maybeSingle();

    if (!dest) {
      return res.json({ error: 'Destination not found for map routes.' }, 404);
    }

    const { data: waypoints } = await supabase
      .from('recommendations')
      .select('id, title, category, lat, lng, estimated_cost, rating, description')
      .eq('destination_id', dest.id)
      .not('lat', 'is', null)
      .not('lng', 'is', null)
      .order('id', { ascending: true });

    const wpList = waypoints || [];
    const routeCoordinates = wpList.map(w => [w.lat, w.lng]);

    return res.json({
      success: true,
      destination: {
        name: dest.name,
        country: dest.country,
        center: [dest.lat, dest.lng],
        zoom: 13
      },
      waypoints: wpList,
      routePolyline: routeCoordinates
    });
  }

  return null;
}

module.exports = { handleRecommendationRoutes };
