const fs = require('fs');
const worker = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js', 'utf8');

const idx = worker.indexOf("store['2026-11-04']");
console.log('store[2026-11-04] in _worker.js at', idx);
if (idx !== -1) {
  console.log(worker.substring(idx - 50, idx + 800));
} else {
  console.log('Searching 2026-11-04 in _worker.js:');
  let pos = 0;
  while (true) {
    const m = worker.indexOf('2026-11-04', pos);
    if (m === -1) break;
    console.log('Match at', m, ':', worker.substring(m - 30, m + 150));
    pos = m + 30;
  }
}
