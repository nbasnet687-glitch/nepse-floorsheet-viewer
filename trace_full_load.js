const fs = require('fs');
const XLSX = require('xlsx');

const filePath = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets/floorsheet_2026-11-04.xlsx';
const wb = XLSX.readFile(filePath);
const sheet = wb.Sheets[wb.SheetNames[0]];

// How index.html parses xlsx:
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

// Column mapping:
const first = rawRows[0], km = {};
for(const k of Object.keys(first)){
  const c=k.toLowerCase().replace(/[^a-z0-9]/g,'');
  if(['stocksymbol','symbol','scrip','symbolname','scripname','stockname','ticker','companysymbol'].includes(c))km.sym=k;
  else if(['contractquantity','quantity','qty','tradedshares','volume','shares','units','tradedqty','quantityunits','totalqty'].includes(c))km.qty=k;
  else if(['contractrate','rate','price','ltp','close','c','tradedprice','execprice','executionprice','raters','ratenpr','pricers','avgprice'].includes(c))km.rate=k;
  else if(['contractamount','amount','turnover','totalamount','contractamt','turnoverrs','value','amountrs','amountnpr','turnovernpr','totalturnover'].includes(c))km.amt=k;
  else if(['contractid','contractno','contractnumber','transactionid','transactionno','sn','serialno','contract','transid','sno','id'].includes(c))km.cid=k;
  else if(['businessdate','date','tradedate','businessdt','transactiondate','transdate'].includes(c))km.bdate=k;
  else if(['tradetime','time','tradetm','transactiontime','executiontime','trtime'].includes(c))km.time=k;
}

const normT = v => {
  if (v == null || v === '') return '';
  if (v instanceof Date) {
    const hh = String(v.getHours()).padStart(2, '0');
    const mm = String(v.getMinutes()).padStart(2, '0');
    const ss = String(v.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  let s = String(v).trim().replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T');
  return s;
};

const toNum = v => +(String(v).replace(/,/g, '').trim()) || 0;

const parsed = [];
for (const raw of rawRows) {
  const sym = String(raw[km.sym] || '').trim().toUpperCase();
  if (!sym) continue;
  const cid = String(raw[km.cid] || '').trim();
  const qty = toNum(raw[km.qty]);
  const rate = toNum(raw[km.rate]);
  const amt = toNum(raw[km.amt]) || (qty * rate);
  let t = normT(raw[km.time]);
  parsed.push({
    contractId: cid,
    stockSymbol: sym,
    contractQuantity: qty,
    contractRate: rate,
    contractAmount: amt,
    tradeTime: t,
    businessDate: '2026-11-04'
  });
}

// Trace synthetic time logic:
const timesFound = new Set(parsed.filter(r => r.tradeTime && r.tradeTime.length >= 5).map(r => r.tradeTime.slice(-8)));
const needSyntheticTimes = timesFound.size < 3 && parsed.length > 20;

const G = {};
for (let i = 0; i < parsed.length; i++) {
  const r = parsed[i];
  let t = r.tradeTime;
  if (needSyntheticTimes || !t) {
    const sec = Math.floor((i / Math.max(parsed.length - 1, 1)) * 14400);
    const hh = String(11 + Math.floor(sec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    t = '2026-11-04T' + hh + ':' + mm + ':' + ss;
  } else {
    if (/^\d{1,2}:\d{2}/.test(t)) {
      const parts = t.split(':');
      t = '2026-11-04T' + parts[0].padStart(2, '0') + ':' + parts[1] + ':' + (parts[2] || '00').slice(0, 2).padStart(2, '0');
    } else if (/^\d{4}-\d{2}-\d{2}/.test(t)) {
      t = t.replace(/\s+/, 'T').slice(0, 19);
    }
  }
  r.tradeTime = t;
  (G['2026-11-04'] = G['2026-11-04'] || []).push(r);
}

// Now run aggregate:
function aggregate(rows){
  const S = {};
  for(const r of rows){
    const sym = r.stockSymbol;
    const q = r.contractQuantity;
    const p = r.contractRate;
    const a = r.contractAmount;
    let t = r.tradeTime;
    const id = r.contractId;
    const s = S[sym] || (S[sym] = {
      sym, qty: 0, amt: 0, trades: 0,
      hi: -1e18, lo: 1e18, lt: '', lid: '', ltp: 0,
      ft: '~', fid: '', fo: 0
    });
    s.qty += q; s.amt += a; s.trades++;
    if(p > s.hi) s.hi = p;
    if(p < s.lo) s.lo = p;
    
    // Numeric-aware contract ID comparison for latest price (LTP)
    const isNewer = t > s.lt || (t === s.lt && (+id && +s.lid ? +id >= +s.lid : id >= s.lid));
    if(isNewer){ s.lt = t; s.lid = id; s.ltp = p; }

    // Numeric-aware contract ID comparison for first open (FO)
    const isOlder = t < s.ft || (t === s.ft && (+id && +s.fid ? +id <= +s.fid : id <= s.fid));
    if(isOlder){ s.ft = t; s.fid = id; s.fo = p; }
  }
  return S;
}

const res = aggregate(G['2026-11-04']);
console.log('--- AGGREGATE RESULTS ---');
console.log('SGHC:', res['SGHC']);
console.log('GCIL:', res['GCIL']);
console.log('NABIL:', res['NABIL']);
