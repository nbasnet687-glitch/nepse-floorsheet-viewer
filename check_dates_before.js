const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = 1533329;
const slice = html.substring(idx - 50000, idx);
const dates = [...slice.matchAll(/\d{4}-\d{2}-\d{2}/g)];
console.log('Dates found before 1533329:');
dates.slice(-5).forEach(d => console.log(d[0], 'at', idx - 50000 + d.index));
