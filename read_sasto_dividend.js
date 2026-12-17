const fs = require('fs');
const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/apply_buffett_and_chart_fixes.js', 'utf8');

const idx = code.indexOf('SASTO_SHARE_DIVIDEND_DB');
console.log('SASTO_SHARE_DIVIDEND_DB at:', idx);
if (idx !== -1) {
  console.log(code.substring(idx - 100, idx + 2500));
}
