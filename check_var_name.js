const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = 1138246;
const varStart = html.lastIndexOf('const ', idx);
console.log(html.substring(varStart, varStart + 200));
