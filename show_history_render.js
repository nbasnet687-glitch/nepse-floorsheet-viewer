const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('f.history.map(');
console.log('f.history.map at:', idx);
if (idx !== -1) {
  console.log(html.slice(idx - 200, idx + 1000));
}
