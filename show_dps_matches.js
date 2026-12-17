const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('auditCompanyFundamentals');
const idxEnd = html.indexOf('f.history.map', idx);
const section = html.slice(idx, idxEnd);

const regex = /(DPS|Dividend Capacity|Distributable Profit)[\s\S]{0,250}/gi;
let m;
while ((m = regex.exec(section)) !== null) {
  console.log('DPS match:');
  console.log(m[0].slice(0, 150));
}
