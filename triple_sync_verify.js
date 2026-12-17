const fs = require('fs');
const crypto = require('crypto');

const src = 'C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html';
const dest1 = 'C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\floorsheet_viewer.html';
const dest2 = 'C:\\Users\\nbasn\\Desktop\\floorsheet_viewer.html';

console.log('Reading source file: ' + src);
const content = fs.readFileSync(src);
const srcHash = crypto.createHash('sha256').update(content).digest('hex');
console.log('Source SHA-256: ' + srcHash);

fs.writeFileSync(dest1, content);
console.log('Wrote to: ' + dest1);

fs.writeFileSync(dest2, content);
console.log('Wrote to: ' + dest2);

const hash1 = crypto.createHash('sha256').update(fs.readFileSync(dest1)).digest('hex');
const hash2 = crypto.createHash('sha256').update(fs.readFileSync(dest2)).digest('hex');

console.log('Dest 1 SHA-256: ' + hash1);
console.log('Dest 2 SHA-256: ' + hash2);

if (srcHash === hash1 && srcHash === hash2) {
  console.log('✅ TRIPLE-SYNC VERIFIED: All 3 files match SHA-256 perfectly!');
} else {
  console.error('❌ Mismatch in SHA-256 hashes!');
  process.exit(1);
}
