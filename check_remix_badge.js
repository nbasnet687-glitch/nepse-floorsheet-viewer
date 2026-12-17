const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /remixActiveDateBadge[\s\S]{0,250}/g;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('--- remixActiveDateBadge MATCH ---');
  console.log(m[0]);
}
