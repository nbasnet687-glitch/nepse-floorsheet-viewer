const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('min-width: 175px !important;');
console.log('Position:', idx);
console.log(html.slice(idx - 100, idx + 400));
