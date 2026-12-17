const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('HORIZONTAL SCALE:');
if (idx !== -1) {
  console.log(html.slice(idx - 100, idx + 800));
}
