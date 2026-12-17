const fs = require('fs');
const crypto = require('crypto');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

const targetLtp = `    // LTP
    cells.push('<td style="font-weight:700" class="num-mono">Rs. ' + pf(s.ltp) + '</td>');`;

const replaceWithPrevClose = `    // Yesterday Stock Price Cell (Prev Close)
    const ydayPriceStr = (s.prevClose && s.prevClose > 0) ? pf(s.prevClose) : (s.fo ? pf(s.fo) : '–');
    cells.push('<td class="r col-prevclose num-mono" style="color:var(--mu);font-weight:600" title="Yesterday Stock Price: Rs ' + ydayPriceStr + '">Rs. ' + ydayPriceStr + '</td>');

    // LTP
    cells.push('<td style="font-weight:700" class="num-mono">Rs. ' + pf(s.ltp) + '</td>');`;

if (html.includes(targetLtp)) {
  html = html.replace(targetLtp, replaceWithPrevClose);
  console.log('✔ Successfully injected Yesterday Price cell before LTP in renderStockRow');
} else {
  console.error('Target LTP not found in html');
  process.exit(1);
}

fs.writeFileSync(indexPath, html, 'utf8');

// Triple-sync across all 3 files
const target1 = 'C:/Users/nbasn/Desktop/floorsheet-viewer/floorsheet_viewer.html';
const target2 = 'C:/Users/nbasn/Desktop/floorsheet_viewer.html';
fs.writeFileSync(target1, html, 'utf8');
fs.writeFileSync(target2, html, 'utf8');

const hash1 = crypto.createHash('sha256').update(html).digest('hex');
const hash2 = crypto.createHash('sha256').update(fs.readFileSync(target1)).digest('hex');
const hash3 = crypto.createHash('sha256').update(fs.readFileSync(target2)).digest('hex');

if (hash1 === hash2 && hash2 === hash3) {
  console.log('✔ TRIPLE-SYNC VERIFIED: ALL THREE FILES BYTE-FOR-BYTE IDENTICAL!');
} else {
  throw new Error('Hash mismatch!');
}
