const fs = require('fs');
const XLSX = require('xlsx');

// Extract the exact load function code from index.html:
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Let's find how load() parses and sets tradeTime and calls aggregate()
const sIdx = html.indexOf('async function load(');
const eIdx = html.indexOf('async function loadBatch(', sIdx);
console.log('load code length:', eIdx - sIdx);

// We can run the exact logic:
const normTMatch = html.match(/const normT = ([\s\S]*?);\s*const normD/);
const normDMatch = html.match(/const normD = ([\s\S]*?);\s*function getBrokerFullName/);
const aggMatch = html.match(/function aggregate\(rows\)\{([\s\S]*?)\}\s*async function save/);

console.log('normT found:', !!normTMatch);
console.log('normD found:', !!normDMatch);
console.log('aggregate found:', !!aggMatch);
