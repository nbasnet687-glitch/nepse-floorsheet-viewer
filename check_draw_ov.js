const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('Object.entries(CH.ov');
console.log('CH.ov in draw at:', idx);
if (idx !== -1) {
  console.log(html.slice(idx - 100, idx + 1500));
} else {
  const idx2 = html.indexOf('CH.ov');
  console.log('CH.ov search:', idx2);
  console.log(html.slice(idx2 - 50, idx2 + 500));
}

const idxPn = html.indexOf('Object.entries(CH.pn');
console.log('CH.pn in draw at:', idxPn);
if (idxPn !== -1) {
  console.log(html.slice(idxPn - 100, idxPn + 1500));
}
