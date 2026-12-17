const fs = require('fs');
const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/apply_tradingview_workspace.js', 'utf8');
console.log('--- 10000 to 18000 ---');
console.log(code.substring(10000, 18000));
