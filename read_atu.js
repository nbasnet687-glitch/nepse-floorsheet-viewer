const fs = require('fs');
const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/apply_trading_upgrade.js', 'utf8');

const idx = code.indexOf("$('tools').innerHTML=");
console.log('apply_trading_upgrade.js tools at:', idx);
if (idx !== -1) {
  console.log(code.substring(idx - 600, idx + 2000));
}
