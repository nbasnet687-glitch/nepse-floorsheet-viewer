const fs = require('fs');

const workerPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js';
const content = fs.readFileSync(workerPath, 'utf8');

const fetchIdx = content.indexOf('fetch(request');
console.log('fetch at', fetchIdx);
console.log(content.substring(fetchIdx - 100, fetchIdx + 800));
