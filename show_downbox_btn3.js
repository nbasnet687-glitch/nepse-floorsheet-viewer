const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('const isAdded = (CH.ov && CH.ov[f.id]) || (CH.pn && CH.pn[f.id]);', 2390000);
console.log(html.slice(idx + 800, idx + 1600));
