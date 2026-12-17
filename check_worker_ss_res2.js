const fs = require('fs');
const worker = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js', 'utf8');

const sIdx = worker.indexOf('onRequestGetShareSansar');
console.log(worker.substring(sIdx + 4200, sIdx + 5200));
