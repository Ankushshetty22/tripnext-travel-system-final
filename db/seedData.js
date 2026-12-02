// Shared Seed Datasets for TripNext Supabase Database
// Contains 12 Destinations, Recommendations, Hotels/Resorts/Services, Sample Itinerary, and 288-Flight Matrix

const destinationsData = [
  {
    name: 'Goa', country: 'India',
    description: 'Golden sandy beaches, vibrant coastal shacks, Portuguese heritage architecture, and exhilarating water sports.',
    best_season: 'November to February', avg_daily_budget: 4500.0, lat: 15.2993, lng: 74.1240,
    image_url: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Beaches', 'Nightlife', 'Seafood', 'Water Sports'])
  },
  {
    name: 'Jaipur', country: 'India',
    description: 'The Pink City of royalty featuring magnificent hill forts, opulent palaces, bustling bazaars, and rich Rajasthani cuisine.',
    best_season: 'October to March', avg_daily_budget: 3800.0, lat: 26.9124, lng: 75.7873,
    image_url: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Heritage', 'Forts & Palaces', 'Culture', 'Handicrafts'])
  },
  {
    name: 'Kerala (Munnar & Alleppey)', country: 'India',
    description: 'Gods Own Country with emerald rolling tea plantations, tranquil backwater houseboats, and ayurvedic wellness retreats.',
    best_season: 'September to March', avg_daily_budget: 4200.0, lat: 9.9312, lng: 76.2673,
    image_url: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Backwaters', 'Tea Gardens', 'Nature', 'Ayurveda'])
  },
  {
    name: 'Manali & Ladakh (Himalayas)', country: 'India',
    description: 'Majestic snow-crested Himalayan peaks, high-altitude alpine passes, serene Buddhist monasteries, and roaring river valleys.',
    best_season: 'May to October', avg_daily_budget: 4800.0, lat: 32.2432, lng: 77.1892,
    image_url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Himalayas', 'Snow', 'Adventure', 'Monasteries'])
  },
  {
    name: 'Udaipur (City of Lakes)', country: 'India',
    description: 'Venice of the East with breathtaking royal palaces floating over serene Lake Pichola, ornate courtyards, and sunset boat cruises.',
    best_season: 'October to March', avg_daily_budget: 4200.0, lat: 24.5854, lng: 73.7125,
    image_url: 'https://images.unsplash.com/photo-1615836245337-f5b9b2303f10?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Lakes', 'Palaces', 'Romantic', 'Heritage'])
  },
  {
    name: 'Varanasi (Kashi)', country: 'India',
    description: 'The ancient spiritual heart of India along the sacred river Ganga with timeless ghats, illuminating evening aartis, and vibrant alleys.',
    best_season: 'October to March', avg_daily_budget: 3200.0, lat: 25.3176, lng: 82.9739,
    image_url: 'https://images.unsplash.com/photo-1561359313-0639aad49ca6?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Spiritual', 'Ghats', 'Ancient Culture', 'Silk Weaving'])
  },
  {
    name: 'Paris', country: 'France',
    description: 'The City of Light captivates with timeless art, grand boulevards, iconic architecture, and world-class culinary mastery.',
    best_season: 'April to October', avg_daily_budget: 16500.0, lat: 48.8566, lng: 2.3522,
    image_url: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Culture', 'Romantic', 'Architecture', 'Food & Wine'])
  },
  {
    name: 'Tokyo', country: 'Japan',
    description: 'A dazzling convergence of futuristic neon skyscrapers, serene Shinto shrines, unmatched gastronomy, and efficient transit.',
    best_season: 'March to May & September to November', avg_daily_budget: 14500.0, lat: 35.6762, lng: 139.6503,
    image_url: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Metropolis', 'Technology', 'Gastronomy', 'History'])
  },
  {
    name: 'Bali', country: 'Indonesia',
    description: 'An island paradise featuring emerald rice terraces, sacred volcanic temples, tranquil surf beaches, and holistic retreats.',
    best_season: 'April to October', avg_daily_budget: 7500.0, lat: -8.4095, lng: 115.1889,
    image_url: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Tropical', 'Relaxation', 'Nature', 'Wellness'])
  },
  {
    name: 'Dubai', country: 'United Arab Emirates',
    description: 'A futuristic desert oasis showcasing the soaring Burj Khalifa, golden desert sand dunes, luxury marinas, and world-class shopping.',
    best_season: 'November to March', avg_daily_budget: 18000.0, lat: 25.2048, lng: 55.2708,
    image_url: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Futuristic', 'Skyline', 'Desert Safari', 'Luxury'])
  },
  {
    name: 'Santorini', country: 'Greece',
    description: 'Iconic volcanic island with whitewashed cliffside villages, sapphire blue-domed churches, and world-renowned Aegean Sea sunsets.',
    best_season: 'May to October', avg_daily_budget: 19500.0, lat: 36.3932, lng: 25.4615,
    image_url: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Cycladic Island', 'Sunsets', 'Caldera Views', 'Romantic'])
  },
  {
    name: 'Swiss Alps (Zermatt & Interlaken)', country: 'Switzerland',
    description: 'Alpine wonder featuring the legendary Matterhorn peak, pristine glacial lakes, cogwheel mountain trains, and Swiss fondue chalets.',
    best_season: 'June to September & December to March', avg_daily_budget: 24000.0, lat: 46.0207, lng: 7.7491,
    image_url: 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=800&q=80',
    tags: JSON.stringify(['Mountains', 'Glaciers', 'Scenic Rail', 'Skiing'])
  }
];

const recommendationsByDest = {
  'Goa': [
    { title: 'Aguada Fort & Portuguese Lighthouse', category: 'Attraction', desc: '17th-century coastal fortress with panoramic Arabian Sea vistas.', cost: 50.0, rating: 4.8, lat: 15.4920, lng: 73.7737, hours: '09:30 - 18:00' },
    { title: 'Basilica of Bom Jesus (UNESCO)', category: 'Culture', desc: 'World Heritage baroque landmark in Old Goa holding sacred mortal relics.', cost: 0.0, rating: 4.9, lat: 15.5009, lng: 73.9116, hours: '09:00 - 18:30' },
    { title: 'Baga & Calangute Beach Watersports', category: 'Activity', desc: 'Parasailing, jet ski, banana boat rides along the vibrant coast.', cost: 1800.0, rating: 4.7, lat: 15.5523, lng: 73.7517, hours: '08:30 - 18:00' },
    { title: 'Fishermans Wharf Riverside Dining', category: 'Dining', desc: 'Authentic Goan kingfish curry, butter garlic prawns, and bebinca.', cost: 1400.0, rating: 4.8, lat: 15.2285, lng: 73.9472, hours: '12:00 - 23:00' }
  ],
  'Jaipur': [
    { title: 'Amber Fort & Sheesh Mahal', category: 'Attraction', desc: 'Majestic hilltop Rajput fortress with intricate mirror work palace.', cost: 500.0, rating: 4.9, lat: 26.9855, lng: 75.8513, hours: '08:00 - 17:30' },
    { title: 'Hawa Mahal (Palace of Winds)', category: 'Culture', desc: 'Iconic five-story pink sandstone palace with 953 ornate latticed jharokhas.', cost: 200.0, rating: 4.8, lat: 26.9239, lng: 75.8267, hours: '09:00 - 17:00' },
    { title: 'Chokhi Dhani Ethnic Cultural Village', category: 'Dining', desc: 'Traditional Rajasthani thali feast with puppet shows, folk dance, and camel rides.', cost: 1200.0, rating: 4.7, lat: 26.7663, lng: 75.8362, hours: '17:30 - 23:00' }
  ],
  'Kerala (Munnar & Alleppey)': [
    { title: 'Munnar Tea Plantations & Eravikulam', category: 'Attraction', desc: 'Endless rolling emerald tea gardens and endangered Nilgiri Tahr sanctuary.', cost: 200.0, rating: 4.9, lat: 10.0889, lng: 77.0595, hours: '08:00 - 16:30' },
    { title: 'Alleppey Backwaters Houseboat Cruise', category: 'Activity', desc: 'Tranquil palm-fringed canals, village lagoons, and fresh Karimeen fry lunch.', cost: 6500.0, rating: 4.9, lat: 9.4981, lng: 76.3388, hours: '11:00 - 17:30' },
    { title: 'Kathakali Traditional Dance Performance', category: 'Culture', desc: 'Vibrant ritualistic dance drama with elaborate makeup and facial expressions.', cost: 400.0, rating: 4.8, lat: 9.9674, lng: 76.2425, hours: '17:00 - 19:00' }
  ],
  'Manali & Ladakh (Himalayas)': [
    { title: 'Solang Valley & Rohtang Snow Pass', category: 'Activity', desc: 'Exhilarating skiing, paragliding, and ATV rides surrounded by snow giants.', cost: 2500.0, rating: 4.9, lat: 32.3166, lng: 77.1578, hours: '09:00 - 17:00' },
    { title: 'Hadimba Wooden Temple & Cedar Forest', category: 'Culture', desc: 'Four-tiered wooden pagoda temple built in 1553 among towering deodar trees.', cost: 50.0, rating: 4.8, lat: 32.2483, lng: 77.1812, hours: '08:00 - 18:00' },
    { title: 'Pangong Tso & High Monasteries', category: 'Attraction', desc: 'Mesmerizing high-altitude color-changing saltwater lake at 14,270 ft.', cost: 1500.0, rating: 5.0, lat: 33.7595, lng: 78.6674, hours: 'All Day' },
    { title: 'Old Manali Apple Orchard Cafe Trail', category: 'Dining', desc: 'Woodfired trout fish, apple crumble pie, and freshly brewed mountain chai.', cost: 750.0, rating: 4.7, lat: 32.2530, lng: 77.1780, hours: '10:00 - 22:30' }
  ],
  'Udaipur (City of Lakes)': [
    { title: 'City Palace Complex & Museum', category: 'Culture', desc: 'Largest palace complex in Rajasthan featuring mirror halls and lake views.', cost: 400.0, rating: 4.9, lat: 24.5764, lng: 73.6835, hours: '09:30 - 17:30' },
    { title: 'Lake Pichola Sunset Boat Cruise', category: 'Activity', desc: 'Glide past Taj Lake Palace and Jag Mandir during golden twilight.', cost: 850.0, rating: 4.8, lat: 24.5770, lng: 73.6780, hours: '16:00 - 18:30' },
    { title: 'Ambrai Waterfront Fine Dining', category: 'Dining', desc: 'Royal Rajasthani Lal Maas and Dal Baati Churma overlooking the illuminated palace.', cost: 1600.0, rating: 4.9, lat: 24.5801, lng: 73.6811, hours: '12:30 - 23:00' }
  ],
  'Varanasi (Kashi)': [
    { title: 'Dashashwamedh Ghat Evening Ganga Aarti', category: 'Culture', desc: 'Mesmerizing sacred ritual of towering brass fire lamps and Vedic chants.', cost: 0.0, rating: 5.0, lat: 25.3076, lng: 83.0107, hours: '18:30 - 20:00' },
    { title: 'Subah-e-Banaras Sunrise Rowing Cruise', category: 'Activity', desc: 'Quiet morning boat ride observing centuries-old bathing ghats and temples.', cost: 600.0, rating: 4.9, lat: 25.3000, lng: 83.0050, hours: '05:30 - 08:00' },
    { title: 'Kashi Chat Bhandar & Thandai Walk', category: 'Dining', desc: 'Sample famous Tamatar Chaat, Palak Chaat, and pistachio saffron thandai.', cost: 300.0, rating: 4.8, lat: 25.3105, lng: 83.0100, hours: '14:00 - 22:00' }
  ],
  'Paris': [
    { title: 'Eiffel Tower Summit & Trocadero', category: 'Attraction', desc: 'Iconic iron lattice tower with panoramic views over the Parisian boulevards.', cost: 2800.0, rating: 4.9, lat: 48.8584, lng: 2.2945, hours: '09:00 - 23:45' },
    { title: 'Louvre Museum & Glass Pyramid', category: 'Culture', desc: 'World largest art museum housing Mona Lisa, Venus de Milo, and royal treasures.', cost: 1900.0, rating: 4.9, lat: 48.8606, lng: 2.3376, hours: '09:00 - 18:00' },
    { title: 'Seine River Sunset Dinner Cruise', category: 'Dining', desc: 'Gourmet French dinner cruise passing Notre-Dame and illuminated bridges.', cost: 6500.0, rating: 4.8, lat: 48.8610, lng: 2.3120, hours: '19:30 - 22:30' }
  ],
  'Tokyo': [
    { title: 'Sensō-ji Ancient Temple & Asakusa', category: 'Culture', desc: 'Tokyo oldest Buddhist temple with towering Thunder Gate and Nakamise market.', cost: 0.0, rating: 4.8, lat: 35.7148, lng: 139.7967, hours: '06:00 - 17:00' },
    { title: 'Shibuya Crossing & Hachiko Statue', category: 'Attraction', desc: 'The world busiest pedestrian crossing surrounded by giant electronic billboards.', cost: 0.0, rating: 4.7, lat: 35.6595, lng: 139.7005, hours: 'Open 24h' },
    { title: 'Tsukiji Outer Market Sushi Trail', category: 'Dining', desc: 'Fresh otoro tuna nigiri, tamagoyaki, and seafood donburi bowls.', cost: 2200.0, rating: 4.9, lat: 35.6655, lng: 139.7708, hours: '08:00 - 14:00' }
  ],
  'Bali': [
    { title: 'Ubud Tegallalang Emerald Rice Terraces', category: 'Attraction', desc: 'Valley of sculpted rice paddies with jungle swings and organic cafes.', cost: 250.0, rating: 4.8, lat: -8.4333, lng: 115.2817, hours: '08:00 - 18:00' },
    { title: 'Tanah Lot Sunset Sea Temple', category: 'Culture', desc: 'Ancient Hindu offshore rock formation temple surrounded by crashing waves.', cost: 350.0, rating: 4.8, lat: -8.6212, lng: 115.0868, hours: '07:00 - 19:00' },
    { title: 'Jimbaran Bay Seafood Candlelight Dinner', category: 'Dining', desc: 'Grilled snapper, jumbo prawns, and sambal matah tables right on the sand.', cost: 2400.0, rating: 4.9, lat: -8.7712, lng: 115.1680, hours: '17:00 - 23:00' }
  ],
  'Dubai': [
    { title: 'Burj Khalifa At The Top (124th Fl)', category: 'Attraction', desc: 'Experience 360-degree vistas from the worlds tallest skyscraper.', cost: 3800.0, rating: 4.9, lat: 25.1972, lng: 55.2744, hours: '09:00 - 23:00' },
    { title: 'Red Dunes Desert 4x4 Safari & BBQ', category: 'Activity', desc: 'Dune bashing, camel trekking, sandboarding, and belly dance dinner show.', cost: 4200.0, rating: 4.8, lat: 24.8310, lng: 55.6720, hours: '15:00 - 21:30' },
    { title: 'Dubai Fountain & Marina Boardwalk', category: 'Attraction', desc: 'Illuminated musical water dancing spectacle against the skyline.', cost: 0.0, rating: 4.8, lat: 25.1950, lng: 55.2780, hours: '18:00 - 23:00' }
  ],
  'Santorini': [
    { title: 'Oia Castle Caldera Sunset Vista', category: 'Attraction', desc: 'The iconic Aegean sunset backdrop over whitewashed cliffside houses.', cost: 0.0, rating: 4.9, lat: 36.4618, lng: 25.3753, hours: 'Open 24h' },
    { title: 'Caldera Catamaran Cruise & Hot Springs', category: 'Activity', desc: 'Sail inside the volcanic crater with snorkeling, hot springs, and Greek BBQ.', cost: 7500.0, rating: 4.9, lat: 36.3860, lng: 25.4300, hours: '10:00 - 15:30' },
    { title: 'Dimitris Ammoudi Bay Seafood Tavern', category: 'Dining', desc: 'Sun-dried octopus and grilled sea bass directly on the sea rocks.', cost: 3600.0, rating: 4.8, lat: 36.4630, lng: 25.3700, hours: '12:00 - 22:30' }
  ],
  'Swiss Alps (Zermatt & Interlaken)': [
    { title: 'Gornergrat Railway to Matterhorn View', category: 'Attraction', desc: 'Cogwheel train climbing to 3,089m with direct vistas of the Matterhorn.', cost: 7800.0, rating: 5.0, lat: 45.9830, lng: 7.7830, hours: '08:00 - 18:00' },
    { title: 'Chez Vrony Traditional Alpine Fondue', category: 'Dining', desc: 'Farmhouse organic mountain cheese fondue on a sun terrace facing the peak.', cost: 4500.0, rating: 4.9, lat: 46.0150, lng: 7.7700, hours: '11:30 - 16:30' }
  ]
};

const servicesData = [
  { dest: 'Goa', type: 'Resort', title: 'Taj Fort Aguada Beach Resort & Spa (Candolim)', provider: 'Taj Luxury Hotels', desc: '5-star heritage sea-facing resort on 16th-century fortress ramparts with private beach access and cliffside infinity pool.', price: 14500.0, rating: 4.9, badge: 'Beachfront Resort', details: JSON.stringify({ room: 'Superior Sea Facing Cottage', inclusions: 'Buffet Breakfast & Airport Pickup', amenities: ['Private Beach', 'Infinity Pool', 'Jiva Spa', 'Free WiFi'] }) },
  { dest: 'Goa', type: 'Resort', title: 'Caravela Beach Resort (Varca White Sands)', provider: 'Advani Hotels', desc: 'Lush 23-acre beachfront paradise on pristine Varca Beach featuring a 9-hole golf course and Ayurvedic spa rejuvenation.', price: 9800.0, rating: 4.8, badge: 'Private Plunge Pool', details: JSON.stringify({ room: 'Oceanfront Villa Suite', inclusions: 'All-inclusive High Tea & Breakfast', amenities: ['Golf Course', 'Private Beach', 'Plunge Pool', 'Ayurveda'] }) },
  { dest: 'Goa', type: 'Hotel', title: 'Lemon Tree Amarante Boutique Hotel', provider: 'Lemon Tree Hotels', desc: 'Chic 4-star boutique hotel located 250m from Candolim Beach with medieval Portuguese courtyard architecture.', price: 5800.0, rating: 4.7, badge: 'Boutique Hotel', details: JSON.stringify({ room: 'Deluxe Heritage Room', cancellation: 'Free cancellation >= 15 days', amenities: ['Swimming Pool', '24/7 Dining', 'Free High-Speed WiFi', 'Fitness Center'] }) },
  { dest: 'Goa', type: 'Hotel', title: 'Hyatt Centric Candolim Premier Hotel', provider: 'Hyatt Hotels', desc: 'Upscale contemporary lifestyle hotel in the vibrant heart of North Goa with rooftop cocktail lounge and business suites.', price: 7200.0, rating: 4.8, badge: 'City Center Luxury', details: JSON.stringify({ room: 'King Room with Balcony', inclusions: 'Executive Breakfast Included', amenities: ['Rooftop Pool', 'Concierge', 'Work Desk', 'Cocktail Lounge'] }) },
  { dest: 'Goa', type: 'Transport', title: 'Goa Airport Sanitized AC Cab Transfer', provider: 'GoaMiles Certified', desc: 'Chauffeur-driven AC sedan directly to your hotel or resort with flight tracking.', price: 1850.0, rating: 4.8, badge: 'Flat Fare', details: JSON.stringify({ vehicle: 'Toyota Etios / Dzire AC', duration: '50 mins' }) },
  { dest: 'Goa', type: 'Activity', title: 'Grand Island Scuba Diving & Dolphin Cruise', provider: 'Goa Ocean Safari', desc: 'PADI certified instructor guided dive, underwater video, and beach BBQ.', price: 3200.0, rating: 4.9, badge: 'Top Rated Adventure', details: JSON.stringify({ duration: '6 Hours', equipment: 'All Scuba Gear Included' }) },

  { dest: 'Manali & Ladakh (Himalayas)', type: 'Resort', title: 'Span Resort & Spa Riverfront Chalet', provider: 'Span Luxury Resorts', desc: 'Charming stone & cedar chalet along the roaring Beas river surrounded by walnut orchards and snow peaks.', price: 8500.0, rating: 4.8, badge: 'Riverside Resort', details: JSON.stringify({ room: 'Grand Riverview Suite', amenities: ['Riverfront Lawns', 'Heated Spa', 'Helipad', 'Trout Fishing'] }) },
  { dest: 'Manali & Ladakh (Himalayas)', type: 'Hotel', title: 'Hotel Snow Valley Heights (Mall Road)', provider: 'Snow Valley Group', desc: 'Centrally heated 4-star hotel located near Mall Road with panoramic vistas of Pir Panjal snow ranges.', price: 4200.0, rating: 4.7, badge: 'Mountain View Hotel', details: JSON.stringify({ room: 'Presidential Himalayan View', amenities: ['Central Heating', 'Rooftop Cafe', 'Free WiFi', 'Travel Desk'] }) },
  { dest: 'Manali & Ladakh (Himalayas)', type: 'Activity', title: 'Solang Valley Paragliding & Ski Pass', provider: 'Himalayan Aero Club', desc: 'Tandem flight from 8,000 ft with experienced pilot and HD GoPro footage.', price: 2800.0, rating: 4.8, badge: 'Thrilling Ride', details: JSON.stringify({ flightDuration: '15 mins', videoIncluded: true }) },

  { dest: 'Jaipur', type: 'Resort', title: 'The Oberoi Rajvilas Luxury Palace Resort', provider: 'Oberoi Hotels & Resorts', desc: '32-acre royal oasis of landscaped gardens, pavilions, and reflecting pools with 280-year-old Shiva temple.', price: 24000.0, rating: 5.0, badge: 'Royal Palace Resort', details: JSON.stringify({ room: 'Luxury Tent with Private Garden', amenities: ['Private Pool', 'Holistic Ayurveda', 'Tennis Courts', 'Peacock Gardens'] }) },
  { dest: 'Jaipur', type: 'Hotel', title: 'ITC Rajputana Luxury Collection Hotel', provider: 'ITC Hotels', desc: 'Architectural masterpiece in red brick echoing traditional havelis, with signature Peshawri dining.', price: 8500.0, rating: 4.8, badge: 'Heritage City Hotel', details: JSON.stringify({ room: 'Thikana Rajputana Suite', amenities: ['Kaya Kalp Spa', 'Peshawri Dining', 'Swimming Pool', 'Valet Parking'] }) },

  { dest: 'Kerala (Munnar & Alleppey)', type: 'Resort', title: 'Kumarakom Lake Resort (Vembanad Backwaters)', provider: 'Paul Resorts & Hotels', desc: 'Reconstructed 16th-century traditional ancestral homes beside the meandering pool and tranquil Lake Vembanad.', price: 16500.0, rating: 4.9, badge: 'Meandering Pool Villa', details: JSON.stringify({ room: 'Heritage Lake View Villa with Private Pool', amenities: ['Private Plunge Pool', 'Ayurvedic Sanctuary', 'Infinity Pool', 'Sunset Cruises'] }) },
  { dest: 'Kerala (Munnar & Alleppey)', type: 'Hotel', title: 'Grand Hyatt Kochi Bolgatty (Waterfront)', provider: 'Hyatt Hotels', desc: 'Spectacular waterfront city hotel set on Bolgatty Island overlooking Vembanad Lake and Kochi city skyline.', price: 9800.0, rating: 4.9, badge: 'Waterfront 5-Star Hotel', details: JSON.stringify({ room: 'Grand King Lake View', amenities: ['Santata Spa', 'Indoor & Outdoor Pools', 'Helipad', 'Marina Access'] }) },

  { dest: 'Udaipur (City of Lakes)', type: 'Resort', title: 'The Leela Palace Udaipur (Lake Pichola Resort)', provider: 'The Leela Palaces', desc: 'Majestic lakefront palace resort accessible by private boat, with grand courtyards and heated swimming pool.', price: 28000.0, rating: 5.0, badge: 'Royal Palace Resort', details: JSON.stringify({ room: 'Grand Heritage Lake View Room', amenities: ['Boat Transfer', 'Heated Pool', 'ESPA Spa', 'Fine Dining Sheesh Mahal'] }) },
  { dest: 'Udaipur (City of Lakes)', type: 'Hotel', title: 'Hotel Lakend (Fateh Sagar Shore Hotel)', provider: 'Lakend Stays', desc: 'Modern 4-star boutique hotel located directly on the tranquil banks of Fateh Sagar Lake.', price: 6400.0, rating: 4.8, badge: 'Lakefront Boutique Hotel', details: JSON.stringify({ room: 'Deluxe Lake View Suite', amenities: ['Lakefront Dining', 'Swimming Pool', 'Free WiFi', 'City Tour Desk'] }) },

  { dest: 'Varanasi (Kashi)', type: 'Resort', title: 'BrijRama Palace Heritage Ghats Resort', provider: 'Brij Hospitality', desc: '210-year-old historic stone palace perched above Darbhanga Ghat with private elevator access from river.', price: 18500.0, rating: 4.9, badge: 'Ganges Heritage Palace', details: JSON.stringify({ room: 'Maharaja Suite with River View', amenities: ['Private Ghat Access', 'Live Classical Music', 'Ayurveda', 'Organic Dining'] }) },
  { dest: 'Varanasi (Kashi)', type: 'Hotel', title: 'Taj Ganges Hotel (Varanasi Cantt)', provider: 'Taj Hotels', desc: 'Spread over 12 acres of lush manicured gardens, providing an oasis of 5-star tranquility in the spiritual city.', price: 8500.0, rating: 4.8, badge: '5-Star Garden Oasis Hotel', details: JSON.stringify({ room: 'Superior Garden View Room', amenities: ['Jiva Spa', 'Outdoor Pool', '24/7 Business Center', 'Fine Dining Varuna'] }) },

  { dest: 'Paris', type: 'Hotel', title: 'Hôtel Plaza Athénée (Avenue Montaigne)', provider: 'Dorchester Collection', desc: 'Haute couture luxury 5-star hotel in Paris with views of the Eiffel Tower and signature red geranium awnings.', price: 38000.0, rating: 5.0, badge: 'Haute Couture Hotel', details: JSON.stringify({ room: 'Deluxe Eiffel Tower Suite', amenities: ['Dior Spa', 'Michelin Dining', 'Concierge', 'Limousine Service'] }) },
  { dest: 'Paris', type: 'Resort', title: 'Les Étangs de Corot Nature & Spa Resort', provider: 'Corot Collection', desc: 'Picturesque lakeside luxury spa retreat surrounded by forests just 15 minutes from central Paris.', price: 22000.0, rating: 4.9, badge: 'Lakeside Spa Resort', details: JSON.stringify({ room: 'Lakefront Prestige Suite', amenities: ['Caudalie Spa', 'Michelin Star Dining', 'Forest Walks', 'Wine Cellar'] }) },

  { dest: 'Tokyo', type: 'Hotel', title: 'Keio Plaza Hotel Shinjuku Premier', provider: 'Keio Group', desc: 'High-rise premier skyscraper hotel in Shinjuku with direct Airport Limousine bus and Tokyo skyline views.', price: 15500.0, rating: 4.8, badge: 'Skyscraper City Hotel', details: JSON.stringify({ room: 'Premier Grand Sky Room', amenities: ['Club Lounge', '11 Restaurants', 'Shuttle to Disney', 'Tea Ceremony Room'] }) },
  { dest: 'Tokyo', type: 'Resort', title: 'Hoshinoya Fuji Glamping & Forest Resort', provider: 'Hoshino Resorts', desc: 'Luxury cabin resort hidden in red pine forests on slopes facing Mount Fuji and Lake Kawaguchi.', price: 32000.0, rating: 5.0, badge: 'Mount Fuji Luxury Resort', details: JSON.stringify({ room: 'Fuji Panoramic Glamping Cabin', amenities: ['Woodburning Fireplaces', 'Forest Cloud Terrace', 'Outdoor Dining', 'Night Astronomy'] }) },

  { dest: 'Bali', type: 'Resort', title: 'Ayana Resort & Spa (Jimbaran Bay)', provider: 'Ayana Hospitality', desc: '90-hectare cliffside resort with private white sand beach, world-famous Rock Bar, and 14 swimming pools.', price: 19500.0, rating: 4.9, badge: 'Clifftop Ocean Resort', details: JSON.stringify({ room: 'Ocean View Pool Villa', amenities: ['14 Pools', 'Private Beach', 'Aquatonic Thalasso Pool', 'Golf Putting Course'] }) },
  { dest: 'Bali', type: 'Hotel', title: 'The Stones Hotel Legian Bali (Autograph Collection)', provider: 'Marriott Bonvoy', desc: 'Chic lifestyle beachfront city hotel in southern Legian with oversized lagoon pool and cabana bars.', price: 8200.0, rating: 4.8, badge: 'Beachfront Lifestyle Hotel', details: JSON.stringify({ room: 'Deluxe Pool View Room', amenities: ['Lagoon Pool', 'Celestine Spa', 'Swim-up Bar', 'Beach Access'] }) },

  { dest: 'Dubai', type: 'Resort', title: 'Atlantis The Palm Ocean & Waterpark Resort', provider: 'Kerzner International', desc: 'Iconic luxury resort on Palm Jumeirah with private beaches, Aquaventure waterpark, and underwater suites.', price: 26500.0, rating: 4.9, badge: 'Palm Island Resort', details: JSON.stringify({ room: 'Imperial Ocean King Suite', amenities: ['Private Beach', 'Underwater Aquarium', 'Nobu Dining', 'Kids Club'] }) },
  { dest: 'Dubai', type: 'Hotel', title: 'Address Downtown Hotel (Burj View)', provider: 'Emaar Hospitality', desc: '5-star flagship hotel directly connected to Dubai Mall with Burj Khalifa views.', price: 22000.0, rating: 4.9, badge: 'Iconic Luxury Hotel', details: JSON.stringify({ room: 'Deluxe Burj Khalifa View', amenities: ['Direct Mall Access', 'Infinity Pool', 'The Spa', '24/7 Concierge'] }) },

  { dest: 'Santorini', type: 'Resort', title: 'Canaves Oia Suites & Luxury Cave Resort', provider: 'Canaves Collection', desc: 'Cliffside cave suites with white caldera architecture, private infinity plunge pools, and Aegean sunset views.', price: 34000.0, rating: 5.0, badge: 'Caldera Sunset Resort', details: JSON.stringify({ room: 'Cave Suite with Private Infinity Plunge Pool', amenities: ['Caldera Pool', 'Private Plunge Pools', 'Wine Tasting Cellar', 'Yacht Charters'] }) },
  { dest: 'Santorini', type: 'Hotel', title: 'Kallisti City & Boutique Hotel (Fira)', provider: 'Kallisti Hotels', desc: 'Elegant modern Cycladic hotel nestled in the heart of Fira town within walking distance of caldera and museums.', price: 11500.0, rating: 4.8, badge: 'Fira Boutique Hotel', details: JSON.stringify({ room: 'Executive Suite with Outdoor Jacuzzi', amenities: ['Large Swimming Pool', 'Pergola Pool Bar', 'Free WiFi', 'Central Location'] }) },

  { dest: 'Swiss Alps (Zermatt & Interlaken)', type: 'Resort', title: 'Hotel Matterhorn FOCUS Design Resort', provider: 'Focus Hospitality', desc: 'Designer chalet resort with outdoor heated spa baths facing the Matterhorn, indoor saltwater grotto, and ski-in access.', price: 21500.0, rating: 5.0, badge: 'Matterhorn Alpine Resort', details: JSON.stringify({ room: 'Matterhorn Skylight Suite', amenities: ['Ski-in Access', 'Heated Outdoor Whirlpool', 'Finnish Sauna', 'Design Lounge'] }) },
  { dest: 'Swiss Alps (Zermatt & Interlaken)', type: 'Hotel', title: 'Hotel Schweizerhof Zermatt', provider: 'Michel Reybier Hospitality', desc: 'Vibrant lifestyle alpine hotel located on Bahnhofstrasse in Zermatt with open kitchen dining and indoor pool.', price: 13500.0, rating: 4.8, badge: 'Alpine Lifestyle Hotel', details: JSON.stringify({ room: 'Chalet Double Room with Balcony', amenities: ['Indoor Pool', 'Saunas', 'Cocktail Bar & DJ', 'Ski Room'] }) }
];

function buildComprehensiveFlights() {
  const origins = [
    { code: 'DEL', city: 'New Delhi' },
    { code: 'BOM', city: 'Mumbai' },
    { code: 'BLR', city: 'Bengaluru' },
    { code: 'HYD', city: 'Hyderabad' },
    { code: 'MAA', city: 'Chennai' },
    { code: 'CCU', city: 'Kolkata' }
  ];

  const dests = [
    { dest: 'Goa', code: 'GOI', city: 'Goa (Dabolim)', domestic: true, basePrice: 3850, dur: '1h 45m' },
    { dest: 'Manali & Ladakh (Himalayas)', code: 'KUU', city: 'Kullu (Manali & Ladakh)', domestic: true, basePrice: 6200, dur: '2h 15m' },
    { dest: 'Jaipur', code: 'JAI', city: 'Jaipur', domestic: true, basePrice: 3200, dur: '1h 30m' },
    { dest: 'Kerala (Munnar & Alleppey)', code: 'COK', city: 'Cochin (Kerala)', domestic: true, basePrice: 3600, dur: '1h 50m' },
    { dest: 'Udaipur (City of Lakes)', code: 'UDR', city: 'Udaipur', domestic: true, basePrice: 3900, dur: '1h 40m' },
    { dest: 'Varanasi (Kashi)', code: 'VNS', city: 'Varanasi', domestic: true, basePrice: 3400, dur: '1h 45m' },
    { dest: 'Paris', code: 'CDG', city: 'Paris (Charles de Gaulle)', domestic: false, basePrice: 38500, dur: '9h 30m' },
    { dest: 'Tokyo', code: 'HND', city: 'Tokyo (Haneda)', domestic: false, basePrice: 42000, dur: '8h 45m' },
    { dest: 'Bali', code: 'DPS', city: 'Bali (Denpasar)', domestic: false, basePrice: 17500, dur: '7h 15m' },
    { dest: 'Dubai', code: 'DXB', city: 'Dubai International', domestic: false, basePrice: 12500, dur: '3h 45m' },
    { dest: 'Santorini', code: 'JTR', city: 'Santorini (Thira)', domestic: false, basePrice: 44000, dur: '12h 15m' },
    { dest: 'Swiss Alps (Zermatt & Interlaken)', code: 'ZRH', city: 'Zurich (Swiss Alps)', domestic: false, basePrice: 41000, dur: '9h 15m' }
  ];

  const flights = [];
  let seq = 100;

  for (const orig of origins) {
    for (const dest of dests) {
      seq++;
      const ecoAirline = dest.domestic ? { name: 'IndiGo', code: '6E', craft: 'Airbus A320neo' }
        : (dest.code === 'CDG' ? { name: 'Air France', code: 'AF', craft: 'Airbus A350-900' }
        : dest.code === 'HND' ? { name: 'All Nippon Airways', code: 'NH', craft: 'Boeing 787-9' }
        : dest.code === 'DPS' ? { name: 'IndiGo', code: '6E', craft: 'Airbus A321neo' }
        : dest.code === 'DXB' ? { name: 'Emirates', code: 'EK', craft: 'Boeing 777-300ER' }
        : dest.code === 'JTR' ? { name: 'Qatar Airways', code: 'QR', craft: 'Boeing 787 Dreamliner' }
        : { name: 'Swiss International Air Lines', code: 'LX', craft: 'Airbus A330-300' });

      flights.push({
        dest: dest.dest,
        flight_number: ecoAirline.code + '-' + (1000 + seq),
        airline: ecoAirline.name, airline_code: ecoAirline.code,
        origin_code: orig.code, origin_city: orig.city,
        dest_code: dest.code, dest_city: dest.city,
        departure_time: '06:15 AM', arrival_time: '08:45 AM', duration: dest.dur,
        stops: 0, aircraft: ecoAirline.craft, cabin_class: 'Economy',
        price: dest.basePrice,
        baggage: dest.domestic ? '15 kg check-in, 7 kg cabin' : '23 kg check-in, 8 kg cabin',
        refundable: 1, rating: 4.8, badge: 'Direct Non-Stop'
      });

      const premAirline = dest.domestic ? { name: 'Vistara', code: 'UK', craft: 'Airbus A321neo' }
        : (dest.code === 'DPS' ? { name: 'Singapore Airlines', code: 'SQ', craft: 'Boeing 787-10' }
        : dest.code === 'DXB' ? { name: 'Emirates', code: 'EK', craft: 'Airbus A380-800' }
        : dest.code === 'CDG' ? { name: 'Air France', code: 'AF', craft: 'Boeing 777-300ER' }
        : dest.code === 'HND' ? { name: 'Japan Airlines', code: 'JL', craft: 'Boeing 787-9' }
        : dest.code === 'JTR' ? { name: 'Qatar Airways', code: 'QR', craft: 'Airbus A350-1000' }
        : { name: 'Swiss International Air Lines', code: 'LX', craft: 'Boeing 777-300ER' });

      flights.push({
        dest: dest.dest,
        flight_number: premAirline.code + '-' + (2000 + seq),
        airline: premAirline.name, airline_code: premAirline.code,
        origin_code: orig.code, origin_city: orig.city,
        dest_code: dest.code, dest_city: dest.city,
        departure_time: '10:45 AM', arrival_time: '01:30 PM', duration: dest.dur,
        stops: 0, aircraft: premAirline.craft, cabin_class: 'Premium Economy',
        price: Math.round(dest.basePrice * (dest.domestic ? 1.45 : 1.55)),
        baggage: dest.domestic ? '20 kg check-in, 7 kg cabin' : '2x 23 kg check-in, 10 kg cabin',
        refundable: 1, rating: 4.9, badge: 'Extra Legroom & Gourmet Dining'
      });

      const bizAirline = dest.domestic ? { name: 'Air India', code: 'AI', craft: 'Airbus A321' }
        : (dest.code === 'DXB' ? { name: 'Emirates', code: 'EK', craft: 'Boeing 777 Business' }
        : dest.code === 'CDG' ? { name: 'Air France', code: 'AF', craft: 'Airbus A350 Business' }
        : dest.code === 'HND' ? { name: 'Japan Airlines', code: 'JL', craft: 'Boeing 787 Sky Suite' }
        : dest.code === 'DPS' ? { name: 'Singapore Airlines', code: 'SQ', craft: 'Airbus A350 Business' }
        : dest.code === 'JTR' ? { name: 'Qatar Airways', code: 'QR', craft: 'Qsuite Business' }
        : { name: 'Swiss International Air Lines', code: 'LX', craft: 'Swiss Business Suite' });

      flights.push({
        dest: dest.dest,
        flight_number: bizAirline.code + '-' + (3000 + seq),
        airline: bizAirline.name, airline_code: bizAirline.code,
        origin_code: orig.code, origin_city: orig.city,
        dest_code: dest.code, dest_city: dest.city,
        departure_time: '03:30 PM', arrival_time: '06:15 PM', duration: dest.dur,
        stops: dest.domestic ? 0 : 1, aircraft: bizAirline.craft, cabin_class: 'Business',
        price: Math.round(dest.basePrice * (dest.domestic ? 2.8 : 2.5)),
        baggage: dest.domestic ? '35 kg check-in, 10 kg cabin' : '40 kg check-in, 12 kg cabin',
        refundable: 1, rating: 5.0, badge: 'Flatbed & Priority Lounge'
      });

      const savAirline = dest.domestic ? { name: 'Akasa Air', code: 'QP', craft: 'Boeing 737 MAX' }
        : (dest.code === 'DXB' ? { name: 'flydubai', code: 'FZ', craft: 'Boeing 737 MAX' }
        : dest.code === 'DPS' ? { name: 'Batik Air', code: 'OD', craft: 'Boeing 737-800' }
        : dest.code === 'CDG' ? { name: 'Lufthansa', code: 'LH', craft: 'Airbus A330' }
        : dest.code === 'HND' ? { name: 'Cathay Pacific', code: 'CX', craft: 'Airbus A350' }
        : dest.code === 'JTR' ? { name: 'Aegean Airlines', code: 'A3', craft: 'Airbus A320neo' }
        : { name: 'Air India', code: 'AI', craft: 'Boeing 787' });

      flights.push({
        dest: dest.dest,
        flight_number: savAirline.code + '-' + (4000 + seq),
        airline: savAirline.name, airline_code: savAirline.code,
        origin_code: orig.code, origin_city: orig.city,
        dest_code: dest.code, dest_city: dest.city,
        departure_time: '07:20 PM', arrival_time: '11:45 PM', duration: '1 Stop',
        stops: 1, aircraft: savAirline.craft, cabin_class: 'Economy',
        price: Math.round(dest.basePrice * 0.85),
        baggage: '15 kg check-in, 7 kg cabin',
        refundable: 1, rating: 4.6, badge: 'Value Saver 1-Stop'
      });
    }
  }
  return flights;
}

const sampleDays = [
  {
    day: 1, date: '2026-12-20', title: 'Arrival in Goa, Fort Aguada & Sunset',
    activities: [
      { time: '10:00 AM', title: 'Check-In & Welcome Drink at Beach Resort', category: 'Stay', cost: 0.0, location: 'Candolim', desc: 'Check in, unpack, and enjoy fresh coconut water by the pool.' },
      { time: '12:30 PM', title: 'Goan Fish Curry & Rice Lunch', category: 'Food', cost: 750.0, location: 'Candolim Beach Road', desc: 'Freshly prepared pomfret fry and aromatic Goan fish curry.' },
      { time: '03:30 PM', title: 'Aguada Fort & Portuguese Lighthouse', category: 'Attraction', cost: 50.0, location: 'Sinquerim', desc: 'Explore historic stone bastions with Arabian sea breezes.' },
      { time: '06:30 PM', title: 'Sunset at Sinquerim Beach & Cocktails', category: 'Activity', cost: 950.0, location: 'Sinquerim Beach', desc: 'Watch golden sunset over waves with live acoustic music.' }
    ]
  },
  {
    day: 2, date: '2026-12-21', title: 'Grand Island Scuba & Water Adventures',
    activities: [
      { time: '08:00 AM', title: 'Boat Cruise to Grand Island & Dolphin Spotting', category: 'Activity', cost: 1200.0, location: 'Boat Jetty', desc: 'Scenic morning cruise spotting playful Indo-Pacific humpback dolphins.' },
      { time: '10:30 AM', title: 'Guided Scuba Diving & Underwater Photos', category: 'Activity', cost: 2000.0, location: 'Grand Island Coral Reef', desc: 'Explore shallow coral gardens with certified PADI dive master.' },
      { time: '05:30 PM', title: 'Anjuna Flea Market Souvenirs & Music', category: 'Shopping', cost: 1500.0, location: 'Anjuna', desc: 'Shop handmade silver jewelry, spices, and organic Goan feni.' }
    ]
  }
];

module.exports = {
  destinationsData,
  recommendationsByDest,
  servicesData,
  buildComprehensiveFlights,
  sampleDays
};
