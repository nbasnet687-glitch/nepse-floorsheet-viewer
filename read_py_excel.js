const fs = require('fs');
const content = fs.readFileSync('C:/Users/nbasn/Documents/NEPSE_Floorsheets/auto_download.py', 'utf8');

const idx = content.indexOf('format_and_save_excel');
console.log(content.slice(idx, idx + 1500));
