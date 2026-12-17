const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('OFFICIAL_20261104_CANDLES');
console.log(html.substring(idx, idx + 1000));
