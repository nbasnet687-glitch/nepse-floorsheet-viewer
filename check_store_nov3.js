const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf("store['2026-11-03']");
console.log('store[2026-11-03] at', idx);
console.log(html.substring(idx - 30, idx + 1000));
