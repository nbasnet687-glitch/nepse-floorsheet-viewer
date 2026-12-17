const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Find openChart
const idx = html.indexOf('function openChart(');
console.log('openChart at:', idx);
if (idx !== -1) {
  console.log(html.slice(idx, idx + 1500));
}

// Find draw()
const idx2 = html.indexOf('function draw(');
console.log('function draw( at:', idx2);
if (idx2 !== -1) {
  console.log(html.slice(idx2, idx2 + 1500));
}
