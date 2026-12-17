const fs = require('fs');
const XLSX = require('xlsx');

const filePath = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets/floorsheet_2026-11-04.xlsx';
const wb = XLSX.readFile(filePath);
const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

const sghcTrades = data.filter(r => r.stockSymbol === 'SGHC');

// Check the trade order in sghcTrades:
console.log('Trade 0 contractId:', sghcTrades[0].contractId, 'tradeTime:', sghcTrades[0].tradeTime, 'rate:', sghcTrades[0].contractRate);
console.log('Trade 1 contractId:', sghcTrades[1].contractId, 'tradeTime:', sghcTrades[1].tradeTime, 'rate:', sghcTrades[1].contractRate);
console.log('Trade N-1 contractId:', sghcTrades[sghcTrades.length - 1].contractId, 'tradeTime:', sghcTrades[sghcTrades.length - 1].tradeTime, 'rate:', sghcTrades[sghcTrades.length - 1].contractRate);

// What if the file was parsed as delimited text or CSV or TSV?
// Or what if XLSX parsing in the browser returned raw tradeTime without date or with date?
console.log('typeof sghcTrades[0].tradeTime:', typeof sghcTrades[0].tradeTime);
console.log('sghcTrades[0].tradeTime:', sghcTrades[0].tradeTime);
