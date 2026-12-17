const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function renderNepseDatePickerPopover');
if (idx !== -1) {
  console.log(html.slice(idx, idx + 1200));
} else {
  console.log('function not found, searching string...');
  const idx2 = html.indexOf('renderNepseDatePickerPopover');
  console.log(html.slice(idx2 - 100, idx2 + 500));
}
