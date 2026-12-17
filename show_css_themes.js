const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /:root\[data-theme=[^\]]+\]\s*\{[^}]*\}/g;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('--- CSS Theme Block ---');
  console.log(m[0].slice(0, 160));
}
