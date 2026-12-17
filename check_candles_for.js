const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function candlesFor(');
console.log('candlesFor at', idx);
console.log(html.substring(idx - 100, idx + 1800));
