const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('const liveVal = f.calcLive ? f.calcLive(c) : \'Active\';');
console.log(html.slice(idx - 100, idx + 1200));
