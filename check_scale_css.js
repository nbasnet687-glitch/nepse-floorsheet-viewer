const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /--table-scale[\s\S]{0,200}/g;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('table-scale match:', m[0]);
}
