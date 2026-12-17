const fs = require('fs');

const workerPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js';
const content = fs.readFileSync(workerPath, 'utf8');

const idx = content.indexOf('onRequestGetFloorsheetSync');
console.log('onRequestGetFloorsheetSync at', idx);
console.log(content.substring(idx, idx + 1500));
