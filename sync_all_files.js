const fs = require('fs');
const crypto = require('crypto');

const srcPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
const targets = [
  'C:/Users/nbasn/Desktop/floorsheet-viewer/floorsheet_viewer.html',
  'C:/Users/nbasn/Desktop/floorsheet_viewer.html'
];

const srcContent = fs.readFileSync(srcPath);
const srcHash = crypto.createHash('sha256').update(srcContent).digest('hex');

console.log('Source index.html SHA256:', srcHash);

targets.forEach(target => {
  fs.writeFileSync(target, srcContent);
  const targetHash = crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex');
  console.log(`Synced ${target} -> SHA256: ${targetHash} (Match: ${targetHash === srcHash})`);
});
