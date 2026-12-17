const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('const LATEST_NEPSE_TODAY_STOCKS =');
console.log('LATEST_NEPSE_TODAY_STOCKS at:', idx);
// Check if the stocks in LATEST_NEPSE_TODAY_STOCKS have .B and .S
const snippet = html.substring(idx, idx + 1000);
console.log(snippet);
