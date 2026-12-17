const fs = require('fs');
const XLSX = require('xlsx');

const filePath = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets/floorsheet_2026-11-04.xlsx';
const wb = XLSX.readFile(filePath);
const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

// Test exact aggregate function from index.html:
function aggregate(rows){
  const S = {};
  const toNumVal = v => {
    if (typeof v === 'number') return isNaN(v) ? 0 : v;
    if (!v) return 0;
    const n = +(String(v).replace(/,/g, '').trim());
    return isNaN(n) ? 0 : n;
  };
  for(const r of rows){
    const sym = (r.stockSymbol || r.symbol || r.Symbol || r.scrip || '').toString().trim().toUpperCase();
    if(!sym) continue;
    const q = toNumVal(r.contractQuantity != null ? r.contractQuantity : (r.quantity || r.qty || 0));
    const p = toNumVal(r.contractRate != null ? r.contractRate : (r.rate || r.price || r.ltp || 0));
    const a = toNumVal(r.contractAmount != null ? r.contractAmount : (r.amount || (q * p)));
    let t = String(r.tradeTime || r.time || '').trim();
    const id = String(r.contractId || r.sn || '').trim();
    const sName = r.securityName || r.name || sym;
    const s = S[sym] || (S[sym] = {
      sym, name: sName, qty: 0, amt: 0, trades: 0,
      hi: -1e18, lo: 1e18, lt: '', lid: '', ltp: 0,
      ft: '~', fid: '', fo: 0
    });
    s.qty += q; s.amt += a; s.trades++;
    if(p > s.hi) s.hi = p;
    if(p < s.lo) s.lo = p;
    
    // Check how LTP and FO are decided:
    const isNewer = t > s.lt || (t === s.lt && (+id && +s.lid ? +id >= +s.lid : id >= s.lid));
    if(isNewer){ s.lt = t; s.lid = id; s.ltp = p; }

    const isOlder = t < s.ft || (t === s.ft && (+id && +s.fid ? +id <= +s.fid : id <= s.fid));
    if(isOlder){ s.ft = t; s.fid = id; s.fo = p; }
  }
  return S;
}

const res = aggregate(data);
console.log('Result for SGHC:', res['SGHC']);
console.log('Result for GCIL:', res['GCIL']);
console.log('Result for NABIL:', res['NABIL']);
