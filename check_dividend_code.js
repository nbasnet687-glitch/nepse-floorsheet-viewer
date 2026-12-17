const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /(dividend|dps|bonus|cash|Dividend History)[\s\S]{0,250}/gi;
let m;
let count = 0;
while ((m = regex.exec(html)) !== null && count < 15) {
  console.log('--- Dividend Match ---');
  console.log(m[0].slice(0, 180));
  count++;
}
