const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /let\s+cur\s*=\s*['"]([^'"]+)['"]/g;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('cur definition:', m[0]);
}

const curIdx = html.indexOf('cur =');
console.log('cur = around index', curIdx);
if (curIdx !== -1) {
  console.log(html.substring(curIdx - 50, curIdx + 200));
}
