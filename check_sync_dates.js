const fs = require('fs');

const syncPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/functions/api/floorsheet/sync.js';
const syncJs = fs.readFileSync(syncPath, 'utf8');

let pos = 0;
while (true) {
  const m = syncJs.indexOf('2026-11-04', pos);
  if (m === -1) break;
  console.log('Match at', m, ':', syncJs.substring(Math.max(0, m - 40), Math.min(syncJs.length, m + 80)));
  pos = m + 20;
}
