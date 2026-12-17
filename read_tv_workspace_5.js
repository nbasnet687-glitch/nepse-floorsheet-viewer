const fs = require('fs');
const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/apply_tradingview_workspace.js', 'utf8');
console.log('--- 18000 to 26000 ---');
console.log(code.substring(18000, 26000));
