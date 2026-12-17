const fs = require('fs');
const crypto = require('crypto');

console.log('--- Applying Fix: Symbol Sanitizer, Yesterday Price Column, Today Date Candle, HTML5 Modernization ---');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

// ============================================================
// 1. ELIMINATE MOJIBAKE / CORRUPTED BINARY ROWS
// ============================================================

// A. Add isValidNepseSymbol helper and localStorage cleaner
const symbolSanitizerCode = `
// ============================================================
// 🛡️ STRICT NEPSE SYMBOL VALIDATOR & MOJIBAKE SANITIZER
// ============================================================
function isValidNepseSymbol(s) {
  if (!s || typeof s !== 'string') return false;
  s = s.trim().toUpperCase();
  // Valid NEPSE tickers are 2-12 characters: uppercase letters, numbers, hyphens
  // Rejects binary garbage, control chars, punctuation blobs like "W <OQ...", ".[TVECP"
  if (!/^[A-Z0-9\\-]{2,12}$/.test(s)) return false;
  // Extra safeguard against high-byte or control character contamination
  if (/[\\x00-\\x1F\\x7F-\\xFF]/.test(s)) return false;
  return true;
}
window.isValidNepseSymbol = isValidNepseSymbol;

function sanitizeAllStores() {
  try {
    if (typeof store !== 'undefined' && store) {
      for (const d in store) {
        if (store[d] && Array.isArray(store[d].stocks)) {
          store[d].stocks = store[d].stocks.filter(s => s && isValidNepseSymbol(s.sym));
        }
      }
    }
    // Also clean localStorage if previously corrupted
    const savedStore = localStorage.getItem('fs_store');
    if (savedStore) {
      try {
        const parsed = JSON.parse(savedStore);
        let modified = false;
        for (const d in parsed) {
          if (parsed[d] && Array.isArray(parsed[d].stocks)) {
            const origLen = parsed[d].stocks.length;
            parsed[d].stocks = parsed[d].stocks.filter(s => s && isValidNepseSymbol(s.sym));
            if (parsed[d].stocks.length !== origLen) modified = true;
          }
        }
        if (modified) {
          localStorage.setItem('fs_store', JSON.stringify(parsed));
          console.log('✔ Cleaned corrupted symbols from localStorage');
        }
      } catch(e) {}
    }
  } catch(err) {
    console.warn('Sanitizer notice:', err);
  }
}
sanitizeAllStores();
`;

// Inject symbol sanitizer right before initialization
const initMarker = '/* ===== INITIALIZATION ===== */';
if (html.includes(initMarker) && !html.includes('function isValidNepseSymbol')) {
  html = html.replace(initMarker, symbolSanitizerCode + '\n' + initMarker);
  console.log('✔ Injected isValidNepseSymbol and sanitizeAllStores');
}

// B. Guard parseDelimitedText against binary / zip / pdf / garbage files
const pdtTarget = 'function parseDelimitedText(text){';
const pdtSafe = `function parseDelimitedText(text){
  if (!text || typeof text !== 'string') return [];
  // Reject binary files (ZIP, XLSX, PDF, executables, or null-byte polluted buffers)
  if (text.startsWith('PK\\x03\\x04') || text.startsWith('%PDF') || /[\\x00-\\x08\\x0E-\\x1A]/.test(text.slice(0, 1000))) {
    console.warn('parseDelimitedText: Detected and rejected binary data');
    return [];
  }`;

if (html.includes(pdtTarget)) {
  html = html.replace(pdtTarget, pdtSafe);
  console.log('✔ Guarded parseDelimitedText against binary corruption');
}

// C. In render(): Filter stocks strictly by isValidNepseSymbol
const renderFilterTarget = 'const q = ($(\'q\') ? $(\'q\').value : \'\').trim().toLowerCase();';
const renderFilterSafe = `// Strict symbol sanitizer: eliminate any binary or corrupted rows
  if (d && Array.isArray(d.stocks)) {
    d.stocks = d.stocks.filter(s => s && isValidNepseSymbol(s.sym));
  }
  const q = ($('q') ? $('q').value : '').trim().toLowerCase();`;

if (html.includes(renderFilterTarget)) {
  html = html.replace(renderFilterTarget, renderFilterSafe);
  console.log('✔ Added stock array sanitization filter in render()');
}

// ============================================================
// 2. SHOW YESTERDAY'S STOCK PRICE (PREV CLOSE) IN TABLE
// ============================================================

// In render(), add "Prev Close (Rs)" header right before "LTP (Rs)"
const oldLtpTh = `  // LTP Header
  const isSortedLtp = (sortK === 'ltp');
  const sortArrowLtp = isSortedLtp ? (sortD > 0 ? ' <span class="sort-indicator active">▲</span>' : ' <span class="sort-indicator active">▼</span>') : ' <span class="sort-indicator inactive">↕</span>';
  thCols.push('<th onclick="sortBy(\\'ltp\\')" title="Sort by Close Price">LTP (Rs)' + sortArrowLtp + '</th>');`;

const newLtpThWithPrevClose = `  // Yesterday Close (Prev Price) Header
  const isSortedPrev = (sortK === 'prevClose');
  const sortArrowPrev = isSortedPrev ? (sortD > 0 ? ' <span class="sort-indicator active">▲</span>' : ' <span class="sort-indicator active">▼</span>') : ' <span class="sort-indicator inactive">↕</span>';
  thCols.push('<th class="col-prevclose" onclick="sortBy(\\'prevClose\\')" title="Yesterday Close / Previous Settled Price (Rs)">Yesterday Price' + sortArrowPrev + '</th>');

  // LTP Header
  const isSortedLtp = (sortK === 'ltp');
  const sortArrowLtp = isSortedLtp ? (sortD > 0 ? ' <span class="sort-indicator active">▲</span>' : ' <span class="sort-indicator active">▼</span>') : ' <span class="sort-indicator inactive">↕</span>';
  thCols.push('<th onclick="sortBy(\\'ltp\\')" title="Sort by Today LTP Price">Today LTP (Rs)' + sortArrowLtp + '</th>');`;

if (html.includes(oldLtpTh)) {
  html = html.replace(oldLtpTh, newLtpThWithPrevClose);
  console.log('✔ Added Yesterday Price (Prev Close) column header');
}

// In renderStockRow(s, i), add the Yesterday Price data cell right before LTP
const oldLtpTd = `    // LTP (Click to copy price)
    cells.push('<td class="r" onclick="event.stopPropagation();copyLtpPrice(' + s.ltp + ', \\'' + s.sym + '\\')" title="Click to copy LTP: Rs ' + s.ltp + '">' +
      '<span class="ltp-interactive-val">' + pf(s.ltp) + '</span>' +
    '</td>');`;

const newLtpTdWithPrevClose = `    // Yesterday Stock Price Cell
    const ydayPriceStr = (s.prevClose && s.prevClose > 0) ? pf(s.prevClose) : (s.fo ? pf(s.fo) : '–');
    cells.push('<td class="r col-prevclose" style="color:var(--mu);font-weight:600" title="Yesterday Stock Price: Rs ' + ydayPriceStr + '">' +
      'Rs ' + ydayPriceStr +
    '</td>');

    // LTP (Click to copy price)
    cells.push('<td class="r" onclick="event.stopPropagation();copyLtpPrice(' + s.ltp + ', \\'' + s.sym + '\\')" title="Click to copy Today LTP: Rs ' + s.ltp + '">' +
      '<span class="ltp-interactive-val">' + pf(s.ltp) + '</span>' +
    '</td>');`;

if (html.includes(oldLtpTd)) {
  html = html.replace(oldLtpTd, newLtpTdWithPrevClose);
  console.log('✔ Added Yesterday Price data cell in renderStockRow');
}

// ============================================================
// 3. USE TODAY'S DATE TO MAKE CANDLE
// ============================================================

// Make sure getEffectiveMarketDate dynamically returns today's local date or latest active date
const targetEffDateFunc = `function getEffectiveMarketDate() {
  if (window.SHARESANSAR_MARKET_DATE && /^\\d{4}-\\d{2}-\\d{2}$/.test(window.SHARESANSAR_MARKET_DATE)) {
    return window.SHARESANSAR_MARKET_DATE;
  }
  if (typeof cur !== 'undefined' && cur && cur !== 'ALL' && typeof store !== 'undefined' && store[cur]) {
    return cur;
  }
  if (typeof store !== 'undefined' && store) {
    const ks = Object.keys(store).filter(d => d && d !== 'ALL' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort();
    if (ks.length) return ks[ks.length - 1];
  }
  if (typeof RAW_TRADES !== 'undefined' && RAW_TRADES) {
    const ks = Object.keys(RAW_TRADES).filter(d => d && d !== 'ALL' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort();
    if (ks.length) return ks[ks.length - 1];
  }
  if (window.LATEST_MARKET_DATE && /^\\d{4}-\\d{2}-\\d{2}$/.test(window.LATEST_MARKET_DATE)) {
    return window.LATEST_MARKET_DATE;
  }
  return '2026-10-26';
}`;

const modernEffDateFunc = `function getEffectiveMarketDate() {
  // Always derive today's date in Asia/Kathmandu (Nepal Standard Time)
  const todayNst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' });
  if (typeof store !== 'undefined' && store && store[todayNst] && store[todayNst].stocks && store[todayNst].stocks.length) {
    return todayNst;
  }
  if (typeof cur !== 'undefined' && cur && cur !== 'ALL' && typeof store !== 'undefined' && store[cur]) {
    return cur;
  }
  if (typeof store !== 'undefined' && store) {
    const ks = Object.keys(store).filter(d => d && d !== 'ALL' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort();
    if (ks.length) return ks[ks.length - 1];
  }
  if (window.SHARESANSAR_MARKET_DATE && /^\\d{4}-\\d{2}-\\d{2}$/.test(window.SHARESANSAR_MARKET_DATE)) {
    return window.SHARESANSAR_MARKET_DATE;
  }
  return todayNst;
}`;

if (html.includes(targetEffDateFunc)) {
  html = html.replace(targetEffDateFunc, modernEffDateFunc);
  console.log('✔ Updated getEffectiveMarketDate to use today date');
}

// In candlesFor(sym, tf, date), ensure today's date candle is created and incorporated!
const targetStoreMerge = `    // Merge in all uploaded sessions from store
    if (typeof store !== 'undefined') {
      for (const [d, sData] of Object.entries(store)) {
        if (d && d !== 'ALL' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d) && sData && sData.stocks) {
          const st = sData.stocks.find(x => x.sym === sym);
          if (st && st.ltp) {
            const exIdx = cList.findIndex(c => c.time === d);
            const bar = {
              time: d,
              open: st.fo || st.open || st.ltp,
              high: Math.max(st.hi || st.ltp, st.ltp, st.open || st.ltp),
              low: Math.min(st.lo || st.ltp, st.ltp, st.open || st.ltp),
              close: st.ltp,
              volume: st.qty || 100,
              turnover: st.amt || (st.qty * st.ltp)
            };
            if (exIdx !== -1) cList[exIdx] = bar;
            else cList.push(bar);
          }
        }
      }
    }`;

const modernStoreMerge = `    // Merge in all uploaded sessions from store (including today's date)
    if (typeof store !== 'undefined') {
      for (const [d, sData] of Object.entries(store)) {
        if (d && d !== 'ALL' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d) && sData && Array.isArray(sData.stocks)) {
          const st = sData.stocks.find(x => x && x.sym && x.sym.toUpperCase() === sym);
          if (st && st.ltp) {
            const exIdx = cList.findIndex(c => c.time === d);
            const bar = {
              time: d,
              open: st.fo || st.open || st.ltp,
              high: Math.max(st.hi || st.ltp, st.ltp, st.open || st.ltp),
              low: Math.min(st.lo || st.ltp, st.ltp, st.open || st.ltp),
              close: st.ltp,
              volume: st.qty || 100,
              turnover: st.amt || (st.qty * st.ltp)
            };
            if (exIdx !== -1) cList[exIdx] = bar;
            else cList.push(bar);
          }
        }
      }
    }

    // Ensure today's date candle is always created from today's active floorsheet
    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' });
    if (typeof cur !== 'undefined' && (cur === todayStr || store[todayStr])) {
      const todaySession = store[todayStr] || (cur === todayStr ? store[cur] : null);
      if (todaySession && Array.isArray(todaySession.stocks)) {
        const todaySt = todaySession.stocks.find(x => x && x.sym && x.sym.toUpperCase() === sym);
        if (todaySt && todaySt.ltp) {
          const exIdx = cList.findIndex(c => c.time === todayStr);
          const todayCandle = {
            time: todayStr,
            open: todaySt.fo || todaySt.open || todaySt.ltp,
            high: Math.max(todaySt.hi || todaySt.ltp, todaySt.ltp, todaySt.open || todaySt.ltp),
            low: Math.min(todaySt.lo || todaySt.ltp, todaySt.ltp, todaySt.open || todaySt.ltp),
            close: todaySt.ltp,
            volume: todaySt.qty || 100,
            turnover: todaySt.amt || (todaySt.qty * todaySt.ltp)
          };
          if (exIdx !== -1) cList[exIdx] = todayCandle;
          else cList.push(todayCandle);
        }
      }
    }`;

if (html.includes(targetStoreMerge)) {
  html = html.replace(targetStoreMerge, modernStoreMerge);
  console.log('✔ Injected explicit today date candle generator in candlesFor');
}

// ============================================================
// 4. HTML5 MODERNIZATION
// ============================================================
// Replace frameborder="0" with modern style="border:none"
html = html.replace(/frameborder="0"/g, 'style="border:none"');

// Ensure modern meta charset and viewport
if (!html.includes('<meta charset="utf-8">') && !html.includes('<meta charset="UTF-8">')) {
  html = html.replace('<head>', '<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">');
  console.log('✔ Ensured HTML5 charset and viewport');
}

// Save updated index.html
fs.writeFileSync(indexPath, html, 'utf8');
console.log('✔ Saved updated index.html, total size:', html.length);

// Triple-sync across all 3 files
const target1 = 'C:/Users/nbasn/Desktop/floorsheet-viewer/floorsheet_viewer.html';
const target2 = 'C:/Users/nbasn/Desktop/floorsheet_viewer.html';
fs.writeFileSync(target1, html, 'utf8');
fs.writeFileSync(target2, html, 'utf8');

const hash1 = crypto.createHash('sha256').update(html).digest('hex');
const hash2 = crypto.createHash('sha256').update(fs.readFileSync(target1)).digest('hex');
const hash3 = crypto.createHash('sha256').update(fs.readFileSync(target2)).digest('hex');

console.log('Triple-sync hashes:');
console.log('index.html:            ', hash1);
console.log('floorsheet_viewer.html:', hash2);
console.log('Desktop/...html:       ', hash3);
if (hash1 === hash2 && hash2 === hash3) {
  console.log('✔ TRIPLE-SYNC VERIFIED: ALL THREE FILES BYTE-FOR-BYTE IDENTICAL!');
} else {
  throw new Error('Hash mismatch!');
}
