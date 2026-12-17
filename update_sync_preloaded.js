const fs = require('fs');

const syncPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/functions/api/floorsheet/sync.js';
let syncJs = fs.readFileSync(syncPath, 'utf8');

const cleanStocksJson = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nov4_clean_stocks.json', 'utf8');

const startIdx = syncJs.indexOf('const PRELOADED_NOV4_STOCKS = [');
if (startIdx !== -1) {
  const endIdx = syncJs.indexOf('];\n', startIdx);
  if (endIdx !== -1) {
    syncJs = syncJs.substring(0, startIdx) + `const PRELOADED_NOV4_STOCKS = ${cleanStocksJson};\n` + syncJs.substring(endIdx + 3);
    fs.writeFileSync(syncPath, syncJs, 'utf8');
    console.log('Successfully updated PRELOADED_NOV4_STOCKS in sync.js');
  }
}
