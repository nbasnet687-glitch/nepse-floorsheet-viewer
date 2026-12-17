const fs = require('fs');
const content = fs.readFileSync('C:/Users/nbasn/Documents/NEPSE_Floorsheets/auto_download.py', 'utf8');
console.log(content.slice(0, 2000));
