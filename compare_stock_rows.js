const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

console.log('--- FIRST renderStockRow (around 2137575) ---');
console.log(html.substring(2137500, 2142500));

console.log('--- SECOND renderStockRow (around 2145731) ---');
console.log(html.substring(2145600, 2150000));
