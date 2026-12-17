const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nepse_fixed_build/index.html', 'utf8');
const idx = 1736536;
const sgIdx = html.indexOf('const sg=[', idx);
console.log(html.substring(sgIdx, sgIdx + 1200));
