const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('const barWidth = (s.qty / mx * 100).toFixed(1');
console.log(html.slice(idx, idx + 2500));
