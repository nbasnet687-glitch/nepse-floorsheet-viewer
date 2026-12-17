const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const sIdx = html.indexOf('function aggregate(rows){');
const eIdx = html.indexOf('async function save(', sIdx);
console.log(html.substring(sIdx, eIdx));
