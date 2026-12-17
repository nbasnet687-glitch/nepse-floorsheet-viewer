const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('displayPopover snippet:');
const idx = html.indexOf('displayPopover');
if (idx !== -1) {
  console.log(html.slice(idx - 100, idx + 200));
}

console.log('displayBtn snippet in ui():');
const idx2 = html.indexOf('const displayBtn');
if (idx2 !== -1) {
  console.log(html.slice(idx2 - 100, idx2 + 250));
}

console.log('Floorsheet schema search:');
const idx3 = html.indexOf('contractId');
if (idx3 !== -1) {
  console.log(html.slice(idx3 - 50, idx3 + 250));
}
