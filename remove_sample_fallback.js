const fs = require('fs');
const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

const targetFallback = `  if (!res.length && typeof LATEST_NEPSE_SAMPLE_TRADES !== 'undefined' && Array.isArray(LATEST_NEPSE_SAMPLE_TRADES)) {
    for (const t of LATEST_NEPSE_SAMPLE_TRADES) {
      if ((t.stockSymbol || t.sym || '').toUpperCase() === sym) res.push(t);
    }
  }`;

const replaceFallback = `  // Strictly only return uploaded trades - no sample trades fallback`;

if (html.includes(targetFallback)) {
  html = html.replace(targetFallback, replaceFallback);
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('✓ Successfully removed sample trades fallback from getTradesForStock!');
} else {
  console.error('ERROR: targetFallback not found!');
  process.exit(1);
}
