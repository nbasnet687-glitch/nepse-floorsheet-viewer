const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('addCandlestickSeries');
console.log('addCandlestickSeries at:', idx);
if (idx !== -1) {
  console.log(html.slice(idx - 100, idx + 800));
}
