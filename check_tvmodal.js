const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const tvModalIdx = html.indexOf('id="tvModal"');
console.log('tvModalIdx:', tvModalIdx);
console.log(html.substring(tvModalIdx - 200, tvModalIdx + 1200));
