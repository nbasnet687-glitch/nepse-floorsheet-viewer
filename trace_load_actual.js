const fs = require('fs');
const XLSX = require('xlsx');

const filePath = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets/floorsheet_2026-11-04.xlsx';
const wb = XLSX.readFile(filePath);

let targetSheetName = wb.SheetNames[0];
for (const sname of wb.SheetNames) {
  if (/trading|floorsheet|report/i.test(sname)) {
    targetSheetName = sname;
    break;
  }
}
const sheet = wb.Sheets[targetSheetName];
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
console.log('headerRowIdx:', headerRowIdx);
let rawRows = [];
if (headerRowIdx !== -1) {
  const headers = aofa[headerRowIdx].map(h => String(h).replace(/[\r\n]/g, '').trim());
  console.log('Detected headers:', headers);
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
} else {
  rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
}
console.log('rawRows count:', rawRows.length);
console.log('rawRows[0]:', rawRows[0]);

// Now run the exact km mapping from load():
const first = rawRows[0], km = {};
for(const k of Object.keys(first)){
  const c=k.toLowerCase().replace(/[^a-z0-9]/g,'');
  if(['stocksymbol','symbol','scrip','symbolname','scripname','stockname','ticker','companysymbol'].includes(c))km.sym=k;
  else if(['contractquantity','quantity','qty','tradedshares','volume','shares','units','tradedqty','quantityunits','totalqty'].includes(c))km.qty=k;
  else if(['contractrate','rate','price','ltp','close','c','tradedprice','execprice','executionprice','raters','ratenpr','pricers','avgprice'].includes(c))km.rate=k;
  else if(['open','o','firstopen'].includes(c))km.open=k;
  else if(['high','h','dayhigh'].includes(c))km.high=k;
  else if(['low','l','daylow'].includes(c))km.low=k;
  else if(['contractamount','amount','turnover','totalamount','contractamt','turnoverrs','value','amountrs','amountnpr','turnovernpr','totalturnover'].includes(c))km.amt=k;
  else if(['contractid','contractno','contractnumber','transactionid','transactionno','sn','serialno','contract','transid','sno','id'].includes(c))km.cid=k;
  else if(['businessdate','date','tradedate','businessdt','transactiondate','transdate'].includes(c))km.bdate=k;
  else if(['tradetime','time','tradetm','transactiontime','executiontime','trtime'].includes(c))km.time=k;
  else if(['securityname','companyname','company','security','stocknamefull','legalname','fullname'].includes(c)&&!km.sname)km.sname=k;
  else if(['buyermemberid','buyerbrokerid','buyermember','buyerno','buyerid','buyercode','buyerbrokingfirmcode','buyerbroker','buyer'].includes(c))km.bbid=k;
  else if(['sellermemberid','sellerbrokerid','sellermember','sellerno','sellerid','sellercode','sellerbrokingfirmcode','sellerbroker','seller'].includes(c))km.sbid=k;
  else if(['buyerbrokername','buyername','buyerfirm','buyerbrokerfirm','buyerbrokermembername'].includes(c)&&!km.bbname)km.bbname=k;
  else if(['sellerbrokername','sellername','sellerfirm','sellerbrokerfirm','sellerbrokermembername'].includes(c)&&!km.sbname)km.sbname=k;
}
console.log('km mapping:', km);

// Now trace synthetic time logic:
const timesFound = new Set(rawRows.filter(r => r[km.time] && String(r[km.time]).length >= 5).map(r => String(r[km.time]).slice(-8)));
console.log('timesFound size:', timesFound.size);
const needSyntheticTimes = timesFound.size < 3 && rawRows.length > 20;
console.log('needSyntheticTimes:', needSyntheticTimes);
