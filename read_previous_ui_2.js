const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nepse_fixed_build/index.html', 'utf8');
const idx = 1736536 + 2500;
console.log(html.substring(idx, idx + 4000));
