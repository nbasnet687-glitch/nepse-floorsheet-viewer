const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('const listItemsHtml = ks.map(k => {');
console.log(html.slice(idx, idx + 1800));
