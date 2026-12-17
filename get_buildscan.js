const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const sIdx = html.indexOf('function buildScan(mode){');
const eIdx = html.indexOf('function runWyScan()', sIdx);
console.log(html.substring(sIdx, eIdx));
