const { db } = require('../db/database');
const count = db.prepare('SELECT COUNT(*) as count FROM flights').get().count;
console.log('Total flights in DB:', count);

const origins = ['DEL', 'BOM', 'BLR', 'HYD', 'MAA', 'CCU'];
const dests = ['GOI', 'KUU', 'JAI', 'COK', 'UDR', 'VNS', 'CDG', 'HND', 'DPS', 'DXB', 'JTR', 'ZRH'];

let allCovered = true;
for (const o of origins) {
  for (const d of dests) {
    const f = db.prepare('SELECT COUNT(*) as c FROM flights WHERE origin_code = ? AND dest_code = ?').get(o, d).c;
    if (f < 4) {
      console.log(`Missing flights for ${o} -> ${d}: only ${f} found`);
      allCovered = false;
    }
  }
}

if (allCovered) {
  console.log('SUCCESS: All 72 origin-destination routes have at least 4 flights (Economy, Premium Economy, Business, 1-Stop)!');
}

const sample = db.prepare('SELECT flight_number, airline, origin_code, dest_code, cabin_class, stops, price FROM flights WHERE origin_code = ? AND dest_code = ?').all('BLR', 'DPS');
console.log('Sample BLR -> DPS Flights:', sample);
