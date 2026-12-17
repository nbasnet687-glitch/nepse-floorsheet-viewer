const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function renderStockRow(s, i)');
console.log(html.slice(idx, idx + 2500));
