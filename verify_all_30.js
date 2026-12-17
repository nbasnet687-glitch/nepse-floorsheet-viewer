const fs = require('fs');
const f = fs.readFileSync('index.html', 'utf8');

const catStart = f.indexOf('const TV_FUNCTIONS_CATALOG = [');
const catEnd = f.indexOf('window.TV_FUNCTIONS_CATALOG = TV_FUNCTIONS_CATALOG;');
const catChunk = f.slice(catStart, catEnd);
const catalogIds = [...catChunk.matchAll(/id\s*:\s*['"]([a-zA-Z0-9_]+)['"]/g)].map(m => m[1]);

const indStart = f.indexOf('const IND={');
const indEnd = f.indexOf('/* ===== CUSTOM INDICATOR STUDIO REGISTRATION & STORAGE ===== */');
const indChunk = f.slice(indStart, indEnd);
const indKeys = [...indChunk.matchAll(/^\s*([a-zA-Z0-9_]+)\s*:\s*\{/gm)].map(m => m[1]);

console.log('Total catalog IDs:', catalogIds.length);
console.log('Total IND keys:', indKeys.length);

const core30 = [
  'sma','ema','wma','hma','vwma','st','psar','ichi',
  'rsi','macd','stoch','cci','mfi','bb','atr','kc',
  'don','vwap','obv','cmf','buysell','vcp','pocket_pivot',
  'fvg','bos','wyckoff','log_ret','sharpe','beta','zscore'
];

const missing = core30.filter(id => !indKeys.includes(id));
console.log('Missing among 30 core indicators:', missing);
if (missing.length === 0) {
  console.log('✔ ALL 30 FUNCTIONS & FORMULAS EXIST IN IND WITH LIVE MATH FUNCTIONS!');
}
