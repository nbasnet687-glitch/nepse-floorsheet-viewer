const fs = require('fs');

const workerPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js';
const content = fs.readFileSync(workerPath, 'utf8');

const sghcIdx = content.indexOf('SGHC');
console.log('SGHC in _worker.js at', sghcIdx);
if (sghcIdx !== -1) {
  console.log(content.substring(sghcIdx - 50, sghcIdx + 300));
}
