const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const sIdx = html.indexOf('function renderStockRow(s, i) {');
console.log(html.substring(sIdx + 500, sIdx + 4500));
