// Flight Routes: Flight Listings, Search, and Live Flight Information API
const { db } = require('../db/database');
const { authenticate, logSystemAction } = require('../middleware/auth');

function handleFlightRoutes(req, res, pathname, method, body, query) {
  // 1. GET /api/flights (Search & list flights)
  if (pathname === '/api/flights' && method === 'GET') {
    const { destination, origin, cabinClass, airline, stops, maxPrice, sortBy } = query;
    let sql = `
      SELECT f.*, d.name as destination_name, d.country
      FROM flights f
      LEFT JOIN destinations d ON d.id = f.destination_id
      WHERE 1=1
    `;
    const params = [];

    if (destination && destination !== 'All') {
      const cleanDest = destination.replace(/\(.*\)/, '').trim();
      const codeMatch = destination.match(/\(([A-Z]{3})\)/);
      const destCode = codeMatch ? codeMatch[1] : cleanDest;
      sql += ` AND (d.name LIKE ? OR f.dest_city LIKE ? OR f.dest_code LIKE ? OR f.dest_code = ?)`;
      params.push(`%${cleanDest}%`, `%${cleanDest}%`, `%${destination}%`, destCode);
    }

    if (origin && origin !== 'All') {
      const cleanOrig = origin.replace(/\(.*\)/, '').trim();
      const codeMatch = origin.match(/\(([A-Z]{3})\)/);
      const origCode = codeMatch ? codeMatch[1] : cleanOrig;
      sql += ` AND (f.origin_city LIKE ? OR f.origin_code LIKE ? OR f.origin_code = ?)`;
      params.push(`%${cleanOrig}%`, `%${origin}%`, origCode);
    }

    if (cabinClass && cabinClass !== 'All') {
      sql += ` AND f.cabin_class = ?`;
      params.push(cabinClass);
    }

    if (airline && airline !== 'All') {
      sql += ` AND f.airline LIKE ?`;
      params.push(`%${airline}%`);
    }

    if (stops !== undefined && stops !== '' && stops !== 'All') {
      sql += ` AND f.stops = ?`;
      params.push(parseInt(stops, 10));
    }

    if (maxPrice && !isNaN(parseFloat(maxPrice))) {
      sql += ` AND f.price <= ?`;
      params.push(parseFloat(maxPrice));
    }

    // Sorting
    if (sortBy === 'price_desc') {
      sql += ` ORDER BY f.price DESC`;
    } else if (sortBy === 'rating_desc') {
      sql += ` ORDER BY f.rating DESC, f.price ASC`;
    } else if (sortBy === 'duration_asc') {
      sql += ` ORDER BY f.duration ASC, f.price ASC`;
    } else {
      sql += ` ORDER BY f.price ASC`; // default lowest price first
    }

    try {
      const flights = db.prepare(sql).all(...params).map(f => ({
        ...f,
        refundable: Boolean(f.refundable),
        details: f.details ? JSON.parse(f.details) : {}
      }));

      if (flights.length === 0 && (cabinClass || stops !== undefined || airline || maxPrice)) {
        // Fallback: If specific sub-filters yielded 0 results, return all flights on this route
        let fallbackSql = `
          SELECT f.*, d.name as destination_name, d.country
          FROM flights f
          LEFT JOIN destinations d ON d.id = f.destination_id
          WHERE 1=1
        `;
        const fbParams = [];
        if (destination && destination !== 'All') {
          const cleanDest = destination.replace(/\(.*\)/, '').trim();
          const codeMatch = destination.match(/\(([A-Z]{3})\)/);
          const destCode = codeMatch ? codeMatch[1] : cleanDest;
          fallbackSql += ` AND (d.name LIKE ? OR f.dest_city LIKE ? OR f.dest_code LIKE ? OR f.dest_code = ?)`;
          fbParams.push(`%${cleanDest}%`, `%${cleanDest}%`, `%${destination}%`, destCode);
        }
        if (origin && origin !== 'All') {
          const cleanOrig = origin.replace(/\(.*\)/, '').trim();
          const codeMatch = origin.match(/\(([A-Z]{3})\)/);
          const origCode = codeMatch ? codeMatch[1] : cleanOrig;
          fallbackSql += ` AND (f.origin_city LIKE ? OR f.origin_code LIKE ? OR f.origin_code = ?)`;
          fbParams.push(`%${cleanOrig}%`, `%${origin}%`, origCode);
        }
        fallbackSql += ` ORDER BY f.price ASC`;
        const fallbackFlights = db.prepare(fallbackSql).all(...fbParams).map(f => ({
          ...f,
          refundable: Boolean(f.refundable),
          details: f.details ? JSON.parse(f.details) : {}
        }));
        if (fallbackFlights.length > 0) {
          return res.json({
            success: true,
            count: fallbackFlights.length,
            flights: fallbackFlights,
            fallbackNotice: 'Showing all scheduled flights available on this route.'
          });
        }
      }

      return res.json({
        success: true,
        count: flights.length,
        flights
      });
    } catch (err) {
      console.error('[Flight Routes] Error querying flights:', err);
      return res.json({ error: 'Failed to retrieve flights: ' + err.message }, 500);
    }
  }

  // 2. GET /api/flights/airports (Airport metadata for dropdowns)
  if (pathname === '/api/flights/airports' && method === 'GET') {
    const origins = [
      { code: 'DEL', city: 'New Delhi', name: 'Indira Gandhi International Airport (DEL)', country: 'India' },
      { code: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj International (BOM)', country: 'India' },
      { code: 'BLR', city: 'Bengaluru', name: 'Kempegowda International Airport (BLR)', country: 'India' },
      { code: 'HYD', city: 'Hyderabad', name: 'Rajiv Gandhi International Airport (HYD)', country: 'India' },
      { code: 'MAA', city: 'Chennai', name: 'Chennai International Airport (MAA)', country: 'India' },
      { code: 'CCU', city: 'Kolkata', name: 'Netaji Subhash Chandra Bose Airport (CCU)', country: 'India' }
    ];

    const destinations = [
      { code: 'GOI', city: 'Goa (Dabolim)', name: 'Dabolim Airport / Mopa (GOI/GOX)', country: 'India' },
      { code: 'KUU', city: 'Kullu (Manali)', name: 'Bhuntar Airport (KUU)', country: 'India' },
      { code: 'IXL', city: 'Leh (Ladakh)', name: 'Kushok Bakula Rimpochee Airport (IXL)', country: 'India' },
      { code: 'JAI', city: 'Jaipur', name: 'Jaipur International Airport (JAI)', country: 'India' },
      { code: 'COK', city: 'Cochin (Kerala)', name: 'Cochin International Airport (COK)', country: 'India' },
      { code: 'UDR', city: 'Udaipur', name: 'Maharana Pratap Airport (UDR)', country: 'India' },
      { code: 'VNS', city: 'Varanasi', name: 'Lal Bahadur Shastri Airport (VNS)', country: 'India' },
      { code: 'CDG', city: 'Paris', name: 'Charles de Gaulle Airport (CDG)', country: 'France' },
      { code: 'HND', city: 'Tokyo (Haneda)', name: 'Haneda Airport (HND)', country: 'Japan' },
      { code: 'NRT', city: 'Tokyo (Narita)', name: 'Narita International Airport (NRT)', country: 'Japan' },
      { code: 'DPS', city: 'Bali', name: 'Ngurah Rai International Airport (DPS)', country: 'Indonesia' },
      { code: 'DXB', city: 'Dubai', name: 'Dubai International Airport (DXB)', country: 'UAE' },
      { code: 'JTR', city: 'Santorini', name: 'Santorini Thira Airport (JTR)', country: 'Greece' },
      { code: 'ZRH', city: 'Zurich (Swiss Alps)', name: 'Zurich Airport (ZRH)', country: 'Switzerland' }
    ];

    return res.json({
      success: true,
      origins,
      destinations
    });
  }

  // 3. GET /api/flights/:id (Flight details by ID)
  const singleFlightMatch = pathname.match(/^\/api\/flights\/(\d+)$/);
  if (singleFlightMatch && method === 'GET') {
    const flightId = parseInt(singleFlightMatch[1], 10);
    try {
      const flight = db.prepare(`
        SELECT f.*, d.name as destination_name, d.country, d.image_url as destination_image
        FROM flights f
        LEFT JOIN destinations d ON d.id = f.destination_id
        WHERE f.id = ?
      `).get(flightId);

      if (!flight) {
        return res.json({ error: 'Flight not found.' }, 404);
      }

      flight.refundable = Boolean(flight.refundable);
      flight.details = flight.details ? JSON.parse(flight.details) : {};

      return res.json({ success: true, flight });
    } catch (err) {
      return res.json({ error: 'Database error: ' + err.message }, 500);
    }
  }

  return null; // Not handled
}

module.exports = { handleFlightRoutes };
