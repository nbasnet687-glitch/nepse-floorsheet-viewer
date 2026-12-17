const fs = require('fs');
const XLSX = require('xlsx');

const buf = fs.readFileSync('C:/Users/nbasn/Documents/NEPSE_Floorsheets/floorsheet_2026-11-04.xlsx');
const wb = XLSX.read(buf, { type: 'buffer' });
const sheet = wb.Sheets[wb.SheetNames[0]];

const jsonDefault = XLSX.utils.sheet_to_json(sheet);
console.log('Default tradeTime type:', typeof jsonDefault[0].tradeTime);
console.log('Default tradeTime value:', jsonDefault[0].tradeTime);

// Check first 5 SGHC trades in default json:
const sghc = jsonDefault.filter(r => r.stockSymbol === 'SGHC');
console.log('First 3 SGHC trades:');
sghc.slice(0, 3).forEach((t, i) => console.log(i, t.contractId, t.tradeTime, t.contractRate));
console.log('Last 3 SGHC trades:');
sghc.slice(-3).forEach((t, i) => console.log(i, t.contractId, t.tradeTime, t.contractRate));
