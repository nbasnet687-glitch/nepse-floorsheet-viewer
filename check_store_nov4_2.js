const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf("store['2026-11-04']");
console.log('store[2026-11-04] in index.html at', idx);
console.log(html.substring(idx - 50, idx + 800));
