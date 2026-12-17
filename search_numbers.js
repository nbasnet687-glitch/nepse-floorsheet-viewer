const fs = require('fs');

['C:/Users/nbasn/Desktop/floorsheet-viewer/index.html',
 'C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js',
 'C:/Users/nbasn/Desktop/floorsheet-viewer/nov3_nov4_cache.json',
 'C:/Users/nbasn/Desktop/floorsheet-viewer/functions/api/floorsheet/sync.js'].forEach(f => {
  if (!fs.existsSync(f)) return;
  const content = fs.readFileSync(f, 'utf8');
  console.log('Searching in', f);
  ['372.17', '311.76', '371.83', '858498', '512438', '1731'].forEach(term => {
    const idx = content.indexOf(term);
    if (idx !== -1) {
      console.log('Found', term, 'at', idx, 'in', f);
      console.log(content.substring(Math.max(0, idx - 100), Math.min(content.length, idx + 200)));
    }
  });
});
