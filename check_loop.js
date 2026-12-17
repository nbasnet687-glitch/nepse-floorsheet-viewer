const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('for(let i = 0; i < totalP; i++){');
console.log(html.substring(idx - 200, idx + 1500));
