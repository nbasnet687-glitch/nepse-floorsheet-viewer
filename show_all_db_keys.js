const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('const NEPSE_FUNDAMENTALS_DB');
const idxEnd = html.indexOf('function getOrEstimateStockFundamentals');
const dbCode = html.slice(idx, idxEnd);

// Find all symbol keys in NEPSE_FUNDAMENTALS_DB
const keys = [];
const regex = /^\s*'([A-Z0-9]+)':\s*\{/gm;
let m;
while ((m = regex.exec(dbCode)) !== null) {
  keys.push(m[1]);
}
console.log('Symbols in NEPSE_FUNDAMENTALS_DB:', keys);
