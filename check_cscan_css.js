const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /#cscan[^{]*\{[^}]*\}/g;
let m;
let found = 0;
while ((m = regex.exec(html)) !== null) {
  found++;
  console.log('CSS match:', m[0]);
}
if (!found) console.log('No direct #cscan CSS found in stylesheets');
