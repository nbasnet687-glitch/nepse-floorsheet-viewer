const fs = require('fs');
const XLSX = require('xlsx');

const buf = fs.readFileSync('C:/Users/nbasn/Documents/NEPSE_Floorsheets/floorsheet_2026-11-04.xlsx');
const wb = XLSX.read(buf, { type: 'buffer' });
const sheet = wb.Sheets[wb.SheetNames[0]];

const aofa = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
let headerRowIdx = -1;
for (let i = 0; i < Math.min(aofa.length, 15); i++) {
  const row = aofa[i];
  if (!Array.isArray(row)) continue;
  const joined = row.map(c => String(c).toLowerCase().replace(/[^a-z]/g, '')).join(' ');
  if ((joined.includes('symbol') || joined.includes('scrip') || joined.includes('stock')) &&
      (joined.includes('rate') || joined.includes('price') || joined.includes('quantity') || joined.includes('contract') || joined.includes('sn'))) {
    headerRowIdx = i;
    break;
  }
}
const headers = aofa[headerRowIdx].map(h => String(h).replace(/[\r\n]/g, '').trim());
const rawRows = [];
for (let i = headerRowIdx + 1; i < aofa.length; i++) {
  const r = aofa[i];
  if (!r || !r.length) continue;
  const obj = {};
  let hasVal = false;
  headers.forEach((h, idx) => {
    if (h) {
      obj[h] = r[idx] !== undefined ? r[idx] : '';
      if (obj[h] !== '') hasVal = true;
    }
  });
  if (hasVal) rawRows.push(obj);
}

// Check how SGHC trades are processed:
const sghcRaw = rawRows.filter(r => r.stockSymbol === 'SGHC');
console.log('sghcRaw count:', sghcRaw.length);

// What if the user parsed it via Delimited Text (CSV/TSV/TXT)?
// Could the file in Downloads or elsewhere have been parsed differently?
// Let's check how many total rows and stocks:
const allSymbols = new Set(rawRows.map(r => r.stockSymbol));
console.log('Unique stocks in floorsheet_2026-11-04.xlsx:', allSymbols.size);
