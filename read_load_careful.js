const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('for(const raw of rawRows){');
console.log(html.substring(idx, idx + 4000));
