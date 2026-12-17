const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function getAvailableDates(');
console.log('getAvailableDates at', idx);
console.log(html.substring(idx, idx + 800));
