const fs = require('fs');
const content = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/uploads/floorsheet_2026-11-18.tsv', 'utf8');
const lines = content.split('\n');
console.log('Total lines:', lines.length);
console.log('First 10 lines:');
lines.slice(0, 10).forEach((l, i) => console.log(i, l));

// Check if any line has garbled binary characters
let garbledCount = 0;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  // check for unprintable or strange characters
  if (/[\x00-\x08\x0E-\x1F\x7F-\x9F]/.test(line)) {
    garbledCount++;
    if (garbledCount <= 5) console.log('Garbled line', i, line.slice(0, 80));
  }
}
console.log('Total garbled lines in floorsheet_2026-11-18.tsv:', garbledCount);
