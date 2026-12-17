const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /th\s*\{[^}]*text-transform\s*:\s*uppercase/gi;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log(m[0]);
}
