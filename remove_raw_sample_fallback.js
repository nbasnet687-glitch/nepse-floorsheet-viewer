const fs = require('fs');
const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

const targetRawList = `const rawList = (RAW_TRADES && RAW_TRADES[d]) || (store[d] && store[d].raw) || LATEST_NEPSE_SAMPLE_TRADES || [];`;
const replaceRawList = `const rawList = (RAW_TRADES && RAW_TRADES[d]) || (store[d] && store[d].raw) || [];`;

if (html.includes(targetRawList)) {
  html = html.replace(targetRawList, replaceRawList);
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('✓ Successfully removed LATEST_NEPSE_SAMPLE_TRADES from rawList fallback!');
} else {
  console.log('- targetRawList not found or already replaced');
}
