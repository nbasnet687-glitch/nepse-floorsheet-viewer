const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('LATEST_NEPSE_TODAY_STOCKS');
console.log('LATEST_NEPSE_TODAY_STOCKS at', idx);
console.log(html.substring(idx - 50, idx + 400));
