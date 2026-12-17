const fs = require('fs');
const XLSX = require('xlsx');

const filePath = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets/floorsheet_2026-11-04.xlsx';
const wb = XLSX.readFile(filePath);
const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

const sghcTrades = data.filter(r => r.stockSymbol === 'SGHC');
console.log('Total SGHC trades:', sghcTrades.length);

const rates = sghcTrades.map(t => t.contractRate);
console.log('Max rate:', Math.max(...rates));
console.log('Min rate:', Math.min(...rates));

const weirdTrades = sghcTrades.filter(t => t.contractRate > 340);
console.log('Trades with rate > 340 count:', weirdTrades.length);
if (weirdTrades.length) {
  console.log('Sample weird trade:', weirdTrades.slice(0, 5));
}
