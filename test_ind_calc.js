const fs = require('fs');

// We can test each indicator in index.html with simulated candles
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Find all IND definitions
const idxStart = html.indexOf('const IND={');
const idxEnd = html.indexOf('function addInd(');
const indCode = html.slice(idxStart, idxEnd);

console.log('IND code length:', indCode.length);
