const fs = require('fs');

const syncPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/functions/api/floorsheet/sync.js';
if (fs.existsSync(syncPath)) {
  const content = fs.readFileSync(syncPath, 'utf8');
  console.log('sync.js size:', content.length);
  const sghcIdx = content.indexOf('SGHC');
  console.log('SGHC in sync.js at', sghcIdx);
  if (sghcIdx !== -1) {
    console.log(content.substring(sghcIdx - 50, sghcIdx + 300));
  }
  const gcilIdx = content.indexOf('GCIL');
  console.log('GCIL in sync.js at', gcilIdx);
  if (gcilIdx !== -1) {
    console.log(content.substring(gcilIdx - 50, gcilIdx + 300));
  }
}
