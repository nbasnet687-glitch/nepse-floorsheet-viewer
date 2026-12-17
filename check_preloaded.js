const fs = require('fs');

const syncPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/functions/api/floorsheet/sync.js';
const syncJs = fs.readFileSync(syncPath, 'utf8');

const idx = syncJs.indexOf('PRELOADED_NOV4_STOCKS');
console.log('PRELOADED_NOV4_STOCKS at', idx);
console.log(syncJs.substring(idx, idx + 300));
