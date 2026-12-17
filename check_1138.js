const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = 1138246;
console.log(html.substring(idx - 300, idx + 400));
