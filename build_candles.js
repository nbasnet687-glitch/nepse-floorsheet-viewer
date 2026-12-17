const fs = require('fs');
const d = JSON.parse(fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nov4_official_today.json', 'utf8'));

const candles = {};
for (const s of d.stocks) {
  candles[s.sym] = [s.open, s.hi, s.lo, s.ltp, s.qty];
}
console.log('Generated candles for', Object.keys(candles).length, 'stocks');
console.log('NABIL:', candles['NABIL']);
console.log('SHIVM:', candles['SHIVM']);
console.log('HRL:', candles['HRL']);
console.log('CIT:', candles['CIT']);

fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nov4_candles_export.json', JSON.stringify(candles));
