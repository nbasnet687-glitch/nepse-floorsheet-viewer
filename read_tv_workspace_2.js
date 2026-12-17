const fs = require('fs');
const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/apply_tradingview_workspace.js', 'utf8');
console.log('--- Middle of apply_tradingview_workspace.js ---');
console.log(code.substring(1500, 5000));
