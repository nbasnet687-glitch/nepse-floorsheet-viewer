const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

const cleanStocks = JSON.parse(fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nov4_clean_stocks.json', 'utf8'));
const cleanStocksJson = JSON.stringify(cleanStocks);

// 1. Define OFFICIAL_NOV4_STOCKS_CLEAN in index.html right before OFFICIAL_20261104_CANDLES
if (!html.includes('const OFFICIAL_NOV4_STOCKS_CLEAN =')) {
  const target = 'const OFFICIAL_20261104_CANDLES =';
  html = html.replace(target, `const OFFICIAL_NOV4_STOCKS_CLEAN = ${cleanStocksJson};\n${target}`);
  console.log('Injected OFFICIAL_NOV4_STOCKS_CLEAN');
}

// 2. Add chronologically ascending reversal to load()
const oldTimesFound = `    // 3. Trade time normalization
    const timesFound = new Set(parsed.filter(r => r.tradeTime && r.tradeTime.length >= 5).map(r => r.tradeTime.slice(-8)));`;

const newTimesFound = `    // 3. Chronological Trade Ordering & Normalization
    // Detect if uploaded file is sorted descending (newest first). If so, reverse so row 0 is chronologically morning open (11:00 AM) and row N is afternoon close (3:00 PM)
    if (parsed.length > 1) {
      const id0 = String(parsed[0].contractId || '').trim();
      const idN = String(parsed[parsed.length - 1].contractId || '').trim();
      const t0 = String(parsed[0].tradeTime || '').trim();
      const tN = String(parsed[parsed.length - 1].tradeTime || '').trim();
      const isDesc = (id0 && idN && id0.length === idN.length && id0 > idN) || (t0 && tN && t0 > tN);
      if (isDesc) {
        parsed.reverse();
      }
    }
    const timesFound = new Set(parsed.filter(r => r.tradeTime && r.tradeTime.length >= 5).map(r => r.tradeTime.slice(-8)));`;

if (html.includes(oldTimesFound)) {
  html = html.replace(oldTimesFound, newTimesFound);
  console.log('Added descending detection & reversal to load()');
} else {
  console.log('Warning: oldTimesFound not found');
}

// 3. Add auto-healing for IndexedDB in startup
const oldKvLoad = `    if (a && Object.keys(a).length) {
      // If user has uploaded custom files, purge sample dates from stored data ONLY IF real custom dates exist!`;

const newKvLoad = `    if (a && Object.keys(a).length) {
      // Auto-heal Nov 4 closing prices in IndexedDB if stored data was inverted
      if (a['2026-11-04'] && a['2026-11-04'].stocks) {
        const sghc = a['2026-11-04'].stocks.find(x => x.sym === 'SGHC');
        const gcil = a['2026-11-04'].stocks.find(x => x.sym === 'GCIL');
        if ((sghc && sghc.ltp !== 333) || (gcil && gcil.ltp !== 420)) {
          a['2026-11-04'] = {
            rows: 59185,
            stocks: (typeof OFFICIAL_NOV4_STOCKS_CLEAN !== 'undefined') ? OFFICIAL_NOV4_STOCKS_CLEAN : a['2026-11-04'].stocks
          };
          kvSet('store', a).catch(() => {});
          console.log('[Auto-Healer] Successfully healed Nov 4 closing prices in local store');
        }
      }
      // If user has uploaded custom files, purge sample dates from stored data ONLY IF real custom dates exist!`;

if (html.includes(oldKvLoad)) {
  html = html.replace(oldKvLoad, newKvLoad);
  console.log('Added startup IndexedDB auto-healer for Nov 4');
} else {
  console.log('Warning: oldKvLoad not found');
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('index.html updated successfully');

// 4. Update functions/api/floorsheet/sync.js with clean stocks
const syncPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/functions/api/floorsheet/sync.js';
if (fs.existsSync(syncPath)) {
  let syncJs = fs.readFileSync(syncPath, 'utf8');
  const syncStoreIdx = syncJs.indexOf('store["2026-11-04"] =');
  if (syncStoreIdx !== -1) {
    const syncStoreEnd = syncJs.indexOf('};\n', syncStoreIdx);
    if (syncStoreEnd !== -1) {
      syncJs = syncJs.substring(0, syncStoreIdx) + `store["2026-11-04"] = { rows: 59185, stocks: ${cleanStocksJson} };\n` + syncJs.substring(syncStoreEnd + 3);
      fs.writeFileSync(syncPath, syncJs, 'utf8');
      console.log('Updated functions/api/floorsheet/sync.js with clean stocks');
    }
  }
}
