const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const sIdx = html.indexOf("store['2026-11-04'] = {");
const endIdx = html.indexOf(";\n  }", sIdx);
console.log('store 2026-11-04 length:', endIdx - sIdx);
console.log(html.substring(sIdx, sIdx + 500));
