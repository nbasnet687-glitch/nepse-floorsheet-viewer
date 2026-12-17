const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = 1533329;
const prevDate = html.lastIndexOf('store[', idx);
console.log(html.substring(prevDate, prevDate + 60));
