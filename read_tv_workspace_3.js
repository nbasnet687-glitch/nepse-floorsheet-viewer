const fs = require('fs');
const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/apply_tradingview_workspace.js', 'utf8');
console.log('--- 5000 to 10000 ---');
console.log(code.substring(5000, 10000));
