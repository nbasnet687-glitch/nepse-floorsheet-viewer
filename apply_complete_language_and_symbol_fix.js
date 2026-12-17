const fs = require('fs');
const crypto = require('crypto');

console.log('--- Applying Complete Language and Symbol Purge Fix ---');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

// ============================================================
// 1. INJECT isValidNepseSymbol & purgeCorruptedStocks INTO FIRST <script>
// ============================================================
const targetFirstScript = `<script>
try {
  if (localStorage.getItem('fs_gemini_model') === 'gemini-2.0-flash' || !localStorage.getItem('fs_gemini_model')) {
    localStorage.setItem('fs_gemini_model', 'gemini-3.8-flash');
  }
} catch(e){}`;

const replacementFirstScript = `<script>
// ============================================================
// 🛡️ STRICT NEPSE SYMBOL VALIDATOR & MOJIBAKE PURGER
// ============================================================
function isValidNepseSymbol(s) {
  if (!s || typeof s !== 'string') return false;
  s = s.trim().toUpperCase();
  // Valid NEPSE tickers are 2-15 characters: uppercase letters, numbers, hyphens, slashes
  // Rejects binary garbage, control chars, punctuation blobs like "W <OQ...", "_CS<K}", ".[TVECP"
  if (!/^[A-Z0-9\\-\\/]{2,15}$/.test(s)) return false;
  // Extra safeguard against control characters, binary bytes, or unicode replacement chars
  if (/[\\x00-\\x1F\\x7F-\\xFF\\uFFFD]/.test(s)) return false;
  return true;
}
window.isValidNepseSymbol = isValidNepseSymbol;

function purgeCorruptedStocks() {
  try {
    // 1. Sanitize in-memory store if loaded
    if (typeof store !== 'undefined' && store) {
      for (const d in store) {
        if (store[d] && Array.isArray(store[d].stocks)) {
          store[d].stocks = store[d].stocks.filter(s => s && isValidNepseSymbol(s.sym));
        }
      }
    }
    // 2. Sanitize SESS if loaded
    if (typeof SESS !== 'undefined' && SESS) {
      for (const d in SESS) {
        if (SESS[d]) {
          for (const sym in SESS[d]) {
            if (!isValidNepseSymbol(sym)) delete SESS[d][sym];
          }
        }
      }
    }
    // 3. Sanitize HIST if loaded
    if (typeof HIST !== 'undefined' && HIST) {
      for (const sym in HIST) {
        if (!isValidNepseSymbol(sym)) delete HIST[sym];
      }
    }
    // 4. Sanitize and purge corrupted localStorage entries
    ['fs_store', 'fs_sess', 'fs_sym'].forEach(k => {
      const val = localStorage.getItem(k);
      if (val) {
        try {
          if (k === 'fs_sym') {
            if (!isValidNepseSymbol(val)) localStorage.removeItem(k);
          } else {
            const parsed = JSON.parse(val);
            let modified = false;
            for (const d in parsed) {
              if (parsed[d] && Array.isArray(parsed[d].stocks)) {
                const before = parsed[d].stocks.length;
                parsed[d].stocks = parsed[d].stocks.filter(s => s && isValidNepseSymbol(s.sym));
                if (parsed[d].stocks.length !== before) modified = true;
              }
            }
            if (modified) localStorage.setItem(k, JSON.stringify(parsed));
          }
        } catch(e) {}
      }
    });
  } catch(err) {
    console.warn('Purge notice:', err);
  }
}
window.purgeCorruptedStocks = purgeCorruptedStocks;
purgeCorruptedStocks();

try {
  if (localStorage.getItem('fs_gemini_model') === 'gemini-2.0-flash' || !localStorage.getItem('fs_gemini_model')) {
    localStorage.setItem('fs_gemini_model', 'gemini-3.8-flash');
  }
} catch(e){}`;

if (html.includes(targetFirstScript)) {
  html = html.replace(targetFirstScript, replacementFirstScript);
  console.log('✔ Injected isValidNepseSymbol and purgeCorruptedStocks into first <script>');
} else {
  console.error('Target first script not found');
  process.exit(1);
}

// ============================================================
// 2. GUARD renderStockRow: NEVER RENDER AN INVALID SYMBOL
// ============================================================
const renderStockRowTarget = `function renderStockRow(s, i) {`;
const renderStockRowSafe = `function renderStockRow(s, i) {
    // Strict symbol safeguard: Never render corrupt or binary symbols
    if (!s || !isValidNepseSymbol(s.sym)) return '';`;

if (html.includes(renderStockRowTarget)) {
  html = html.replace(renderStockRowTarget, renderStockRowSafe);
  console.log('✔ Added strict symbol guard to renderStockRow');
} else {
  console.warn('Could not find renderStockRowTarget');
}

// ============================================================
// 3. PURGE AT START OF render()
// ============================================================
const renderStartTarget = `function render(){
  window.store = store;`;

const renderStartSafe = `function render(){
  if (typeof purgeCorruptedStocks === 'function') purgeCorruptedStocks();
  window.store = store;`;

if (html.includes(renderStartTarget)) {
  html = html.replace(renderStartTarget, renderStartSafe);
  console.log('✔ Added purgeCorruptedStocks() at top of render()');
}

// ============================================================
// 4. GUARD parseDelimitedText TO NEVER PARSE BINARY DATA
// ============================================================
const pdtTarget = `function parseDelimitedText(text){`;
const pdtSafe = `function parseDelimitedText(text){
  if (!text || typeof text !== 'string') return [];
  // Reject binary files (ZIP, XLSX, PDF, executables, or control-byte contaminated data)
  if (text.startsWith('PK\\x03\\x04') || text.startsWith('%PDF') || /[\\x00-\\x08\\x0E-\\x1A]/.test(text.slice(0, 1000))) {
    console.warn('parseDelimitedText: Detected and rejected binary data');
    return [];
  }`;

if (html.includes(pdtTarget) && !html.includes('parseDelimitedText: Detected and rejected binary data')) {
  html = html.replace(pdtTarget, pdtSafe);
  console.log('✔ Guarded parseDelimitedText against binary data');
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
  console.log('✔ TRIPLE-SYNC VERIFIED: ALL THREE TARGETS ARE BYTE-FOR-BYTE IDENTICAL!');
} else {
  throw new Error('Hash mismatch across targets!');
}
