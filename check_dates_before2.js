const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = 1533329;
const slice = html.substring(idx - 250000, idx);
const dates = [...slice.matchAll(/\b2026-\d{2}-\d{2}\b/g)];
console.log('Dates found before 1533329:');
dates.forEach(d => console.log(d[0], 'at', idx - 250000 + d.index));
