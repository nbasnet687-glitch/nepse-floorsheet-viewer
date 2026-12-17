const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = 1533329;
const varStart = html.lastIndexOf('store[', idx);
console.log('store[...] before 1533329 at', varStart);
if (varStart !== -1) {
  console.log(html.substring(varStart - 50, varStart + 200));
}
