const fs = require('fs');
const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/apply_tradingview_workspace.js', 'utf8');
console.log('Length:', code.length);
console.log(code.substring(0, 1500));
