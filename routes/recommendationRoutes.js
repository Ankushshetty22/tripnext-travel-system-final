// Travel Recommendations & Map Routes
// Use Cases: "Get Travel Recommendations", "View Map and Routes"
const { db } = require('../db/database');

function handleRecommendationRoutes(req, res, pathname, method, body, query) {
  // 1. GET /api/destinations
  if (pathname === '/api/destinations' && method === 'GET') {
    const list = db.prepare('SELECT * FROM destinations ORDER BY name ASC').all();
    const destinations = list.map(d => ({
      ...d,
      tags: d.tags ? JSON.parse(d.tags) : []
    }));
    return res.json({ success: true, destinations });
  }

  // 2. GET /api/destinations/:id
  const destMatch = pathname.match(/^\/api\/destinations\/(\d+)$/);
  if (destMatch && method === 'GET') {
    const id = parseInt(destMatch[1]);
    const destination = db.prepare('SELECT * FROM destinations WHERE id = ?').get(id);
    if (!destination) {
      return res.json({ error: 'Destination not found.' }, 404);
    }
    const recommendations = db.prepare('SELECT * FROM recommendations WHERE destination_id = ?').all(id);
    return res.json({
      success: true,
      destination: {
        ...destination,
        tags: destination.tags ? JSON.parse(destination.tags) : [],
        recommendations
      }
    });
  }

  // 3. GET /api/recommendations (Filter by destination name or id)
  if (pathname === '/api/recommendations' && method === 'GET') {
    const destParam = query.destination || query.dest;
    let recs;

    if (destParam) {
      const dest = db.prepare('SELECT id FROM destinations WHERE name LIKE ?').get(`%${destParam}%`);
      if (dest) {
        recs = db.prepare(`
          SELECT r.*, d.name as destination_name 
          FROM recommendations r
          JOIN destinations d ON d.id = r.destination_id
          WHERE r.destination_id = ?
          ORDER BY r.rating DESC
        `).all(dest.id);
      } else {
        recs = [];
      }
    } else {
      recs = db.prepare(`
        SELECT r.*, d.name as destination_name 
        FROM recommendations r
        JOIN destinations d ON d.id = r.destination_id
        ORDER BY r.rating DESC LIMIT 30
      `).all();
    }

    return res.json({
      success: true,
      recommendations: recs
    });
  }

  // 4. GET /api/recommendations/routes/:destination (View Map and Routes)
  const routeMatch = pathname.match(/^\/api\/recommendations\/routes\/([^/]+)$/);
  if (routeMatch && method === 'GET') {
    const destName = decodeURIComponent(routeMatch[1]);
    const dest = db.prepare('SELECT * FROM destinations WHERE name LIKE ?').get(`%${destName}%`);

    if (!dest) {
      return res.json({ error: 'Destination not found for map routes.' }, 404);
    }

    const waypoints = db.prepare(`
      SELECT id, title, category, lat, lng, estimated_cost, rating, description
      FROM recommendations
      WHERE destination_id = ? AND lat IS NOT NULL AND lng IS NOT NULL
      ORDER BY id ASC
    `).all(dest.id);

    // Build simulated route segments between points
    const routeCoordinates = waypoints.map(w => [w.lat, w.lng]);

    return res.json({
      success: true,
      destination: {
        name: dest.name,
        country: dest.country,
        center: [dest.lat, dest.lng],
        zoom: 13
      },
      waypoints,
      routePolyline: routeCoordinates
    });
  }

  return null;
}

module.exports = { handleRecommendationRoutes };
