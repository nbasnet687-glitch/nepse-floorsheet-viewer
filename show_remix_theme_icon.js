const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('remixThemeIcon');
console.log('remixThemeIcon at:', idx);
if (idx !== -1) {
  console.log(html.slice(idx - 150, idx + 400));
}
