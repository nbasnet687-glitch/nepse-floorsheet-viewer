const fs = require('fs');
const XLSX = require('xlsx');

const filePath = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets/floorsheet_2026-11-04.xlsx';
console.log('Reading:', filePath);
const wb = XLSX.readFile(filePath);
console.log('Sheet names:', wb.SheetNames);
const sheet = wb.Sheets[wb.SheetNames[0]];
const data = XLSX.utils.sheet_to_json(sheet);
console.log('Total rows:', data.length);
console.log('First row:', data[0]);
console.log('Second row:', data[1]);
console.log('Last row:', data[data.length - 1]);

// Check SGHC trades in this file:
const sghcTrades = data.filter(r => {
  const sym = r['Stock Symbol'] || r['stockSymbol'] || r['Symbol'] || r['Security Symbol'] || r['scrip'] || Object.values(r).find(v => v === 'SGHC');
  return sym === 'SGHC';
});
console.log('SGHC trades count:', sghcTrades.length);
if (sghcTrades.length) {
  console.log('First SGHC trade:', sghcTrades[0]);
  console.log('Last SGHC trade:', sghcTrades[sghcTrades.length - 1]);
}
