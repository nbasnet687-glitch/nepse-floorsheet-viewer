const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = 3444210;
console.log(html.slice(idx + 2000, idx + 4000));
