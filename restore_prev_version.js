const fs = require('fs');
const crypto = require('crypto');

console.log('Restoring previous version to all locations...');

const prevContent = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html.prev_version');
const prevHash = crypto.createHash('sha256').update(prevContent).digest('hex');

const targets = [
  'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html',
  'C:/Users/nbasn/Desktop/floorsheet-viewer/floorsheet_viewer.html',
  'C:/Users/nbasn/Desktop/floorsheet_viewer.html'
];

targets.forEach(t => {
  fs.writeFileSync(t, prevContent);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(t)).digest('hex');
  console.log(`Restored ${t} -> SHA256: ${hash} (Matches prev: ${hash === prevHash})`);
});
