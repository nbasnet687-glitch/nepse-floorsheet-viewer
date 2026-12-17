const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function toggleChartSignal');
console.log('function toggleChartSignal at:', idx);
if (idx !== -1) {
  console.log(html.slice(idx - 50, idx + 400));
} else {
  console.log('toggleChartSignal does NOT exist!');
}
