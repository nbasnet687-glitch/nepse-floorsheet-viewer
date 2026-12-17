const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('const NEPSE_FUNDAMENTALS_DB');
console.log('NEPSE_FUNDAMENTALS_DB at:', idx);
if (idx !== -1) {
  console.log(html.slice(idx, idx + 2500));
}
