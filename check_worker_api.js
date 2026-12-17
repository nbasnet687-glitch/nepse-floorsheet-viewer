const fs = require('fs');
const worker = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js', 'utf8');

const sIdx = worker.indexOf('onRequestGetShareSansar');
console.log('onRequestGetShareSansar:', worker.substring(sIdx, sIdx + 1000));

const fIdx = worker.indexOf('onRequestGetFloorsheetSync');
console.log('onRequestGetFloorsheetSync:', worker.substring(fIdx, fIdx + 1000));
