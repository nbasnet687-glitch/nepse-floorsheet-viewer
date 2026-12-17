const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');
const idx = 7850647 + 5500;
console.log(html.substring(idx, idx + 4000));
