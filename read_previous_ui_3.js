const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nepse_fixed_build/index.html', 'utf8');
const idx = 1736536;
console.log(html.substring(idx + 3500, idx + 6500));
