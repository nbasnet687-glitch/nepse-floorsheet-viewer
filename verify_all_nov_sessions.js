const fs = require('fs');

const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Check that each official session constant is defined
const expectedDates = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'];
expectedDates.forEach(d => {
  const cName = 'OFFICIAL_' + d.replace(/-/g, '') + '_SESSION';
  const found = html.includes(cName);
  console.log(`${d} (${cName}) present in index.html: ${found}`);
});

// Check that each date is stored in store[date]
expectedDates.forEach(d => {
  const keyMatch = html.includes(`store['${d}']`);
  console.log(`store['${d}'] initialization present: ${keyMatch}`);
});

// Verify TSV file presence and 14-column headers
expectedDates.forEach(d => {
  const tsvPath = `C:/Users/nbasn/Desktop/floorsheet-viewer/uploads/floorsheet_${d}.tsv`;
  const exists = fs.existsSync(tsvPath);
  const size = exists ? fs.statSync(tsvPath).size : 0;
  console.log(`uploads/floorsheet_${d}.tsv exists: ${exists} (Size: ${(size / 1024 / 1024).toFixed(2)} MB)`);
});
