const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function render()');
const idxTable = html.indexOf('thead', idx);
console.log('thead in render:', idxTable);
if (idxTable !== -1) {
  console.log(html.slice(idxTable - 100, idxTable + 3500));
}
