const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /topbarDateDropdownBtn[\s\S]{0,100}/g;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log(m[0]);
}

const bRegex = /id=["']dateBtn["']|id=["']dateBadge["']|class=["'][^"']*date-btn[^"']*["']/gi;
while ((m = bRegex.exec(html)) !== null) {
  console.log('Button match:', m[0]);
}
