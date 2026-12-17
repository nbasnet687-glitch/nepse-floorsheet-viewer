const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function mkc(');
console.log('function mkc at:', idx);
if (idx !== -1) {
  console.log(html.slice(idx, idx + 1500));
}
