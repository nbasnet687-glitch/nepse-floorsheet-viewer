const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('for(const[k,p]of Object.entries(CH.ov))');
console.log(html.slice(idx - 100, idx + 2500));
