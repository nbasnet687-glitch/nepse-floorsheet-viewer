const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Find table header generation for stocks view
const idx = html.indexOf('col-turnover');
const idx2 = html.indexOf('col-vwap');
console.log('col-turnover idx:', idx, 'col-vwap idx:', idx2);

if (idx !== -1) {
  console.log('Around col-turnover:');
  console.log(html.slice(idx - 200, idx + 400));
}

// Find table row rendering for stocks
const idxRow = html.indexOf('<td>Rs. ');
if (idxRow !== -1) {
  console.log('Around <td>Rs. :');
  console.log(html.slice(idxRow - 100, idxRow + 500));
}
