// Flight Routes: Flight Listings, Search, and Live Flight Information API (Supabase Edition)
const { getSupabase } = require('../db/supabase');

async function handleFlightRoutes(req, res, pathname, method, body, query) {
  const supabase = getSupabase();

  // 1. GET /api/flights
  if (pathname === '/api/flights' && method === 'GET') {
    const { destination, origin, cabinClass, airline, stops, maxPrice, sortBy } = query;

    try {
      // Fetch flights with joined destination metadata, then filter cleanly
      const { data: rawFlights, error } = await supabase
        .from('flights')
        .select('*, destinations(name, country)');

      if (error) return res.json({ error: error.message }, 500);

      const allFlights = (rawFlights || []).map(f => ({
        ...f,
        destination_name: f.destinations ? f.destinations.name : '',
        country: f.destinations ? f.destinations.country : '',
        refundable: Boolean(f.refundable),
        details: f.details ? (typeof f.details === 'string' ? JSON.parse(f.details) : f.details) : {}
      }));

      const matchOriginAndDest = (f) => {
        if (destination && destination !== 'All') {
          const cleanDest = destination.replace(/\(.*\)/, '').trim().toLowerCase();
          const codeMatch = destination.match(/\(([A-Z]{3})\)/);
          const destCode = (codeMatch ? codeMatch[1] : cleanDest).toLowerCase();
          const okDest = (f.destination_name || '').toLowerCase().includes(cleanDest)
            || (f.dest_city || '').toLowerCase().includes(cleanDest)
            || (f.dest_code || '').toLowerCase().includes(destination.toLowerCase())
            || (f.dest_code || '').toLowerCase() === destCode;
          if (!okDest) return false;
        }
        if (origin && origin !== 'All') {
          const cleanOrig = origin.replace(/\(.*\)/, '').trim().toLowerCase();
          const codeMatch = origin.match(/\(([A-Z]{3})\)/);
          const origCode = (codeMatch ? codeMatch[1] : cleanOrig).toLowerCase();
          const okOrig = (f.origin_city || '').toLowerCase().includes(cleanOrig)
            || (f.origin_code || '').toLowerCase().includes(origin.toLowerCase())
            || (f.origin_code || '').toLowerCase() === origCode;
          if (!okOrig) return false;
        }
        return true;
      };

      const routeMatched = allFlights.filter(matchOriginAndDest);
      let filtered = routeMatched.filter(f => {
        if (cabinClass && cabinClass !== 'All' && f.cabin_class !== cabinClass) return false;
        if (airline && airline !== 'All' && !(f.airline || '').toLowerCase().includes(airline.toLowerCase())) return false;
        if (stops !== undefined && stops !== '' && stops !== 'All' && f.stops !== parseInt(stops, 10)) return false;
        if (maxPrice && !isNaN(parseFloat(maxPrice)) && f.price > parseFloat(maxPrice)) return false;
        return true;
      });

      const sortList = (list) => {
        if (sortBy === 'price_desc') return list.sort((a, b) => b.price - a.price);
        if (sortBy === 'rating_desc') return list.sort((a, b) => (b.rating - a.rating) || (a.price - b.price));
        if (sortBy === 'duration_asc') return list.sort((a, b) => String(a.duration).localeCompare(String(b.duration)) || (a.price - b.price));
        return list.sort((a, b) => a.price - b.price);
      };

      if (filtered.length === 0 && routeMatched.length > 0 && (cabinClass || stops !== undefined || airline || maxPrice)) {
        const fallbackFlights = sortList(routeMatched);
        return res.json({
          success: true,
          count: fallbackFlights.length,
          flights: fallbackFlights,
          fallbackNotice: 'Showing all scheduled flights available on this route.'
        });
      }

      filtered = sortList(filtered);
      return res.json({ success: true, count: filtered.length, flights: filtered });
    } catch (err) {
      console.error('[Flight Routes] Error querying flights:', err);
      return res.json({ error: 'Failed to retrieve flights: ' + err.message }, 500);
    }
  }

  // 2. GET /api/flights/airports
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

    return res.json({ success: true, origins, destinations });
  }

  // 3. GET /api/flights/:id
  const singleFlightMatch = pathname.match(/^\/api\/flights\/(\d+)$/);
  if (singleFlightMatch && method === 'GET') {
    const flightId = parseInt(singleFlightMatch[1], 10);
    const { data: flight, error } = await supabase
      .from('flights')
      .select('*, destinations(name, country, image_url)')
      .eq('id', flightId)
      .maybeSingle();

    if (error) return res.json({ error: error.message }, 500);
    if (!flight) return res.json({ error: 'Flight not found.' }, 404);

    return res.json({
      success: true,
      flight: {
        ...flight,
        destination_name: flight.destinations ? flight.destinations.name : '',
        country: flight.destinations ? flight.destinations.country : '',
        destination_image: flight.destinations ? flight.destinations.image_url : '',
        refundable: Boolean(flight.refundable),
        details: flight.details ? JSON.parse(flight.details) : {}
      }
    });
  }

  return null;
}

module.exports = { handleFlightRoutes };
