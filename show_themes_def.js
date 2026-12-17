const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = 2489761;
console.log(html.slice(idx - 1200, idx + 1200));
