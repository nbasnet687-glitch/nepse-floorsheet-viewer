const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('table-layout: auto !important;');
if (idx !== -1) {
  console.log(html.slice(idx - 600, idx + 800));
}
