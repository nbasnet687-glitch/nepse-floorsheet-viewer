const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf("'2026-11-04'");
console.log('2026-11-04 in index.html at', idx);
console.log(html.substring(idx - 50, idx + 400));
