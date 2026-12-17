const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('.topbar-date-btn');
if (idx !== -1) {
  console.log(html.slice(idx, idx + 800));
}
