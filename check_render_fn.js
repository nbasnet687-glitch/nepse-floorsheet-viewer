const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function render()');
if (idx !== -1) {
  console.log(html.slice(idx, idx + 2500));
} else {
  const idx2 = html.indexOf('function renderStocksTable');
  console.log('renderStocksTable:', idx2);
  if (idx2 !== -1) console.log(html.slice(idx2, idx2 + 1000));
}
