const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const match = html.indexOf('id="cscan"');
console.log(html.substring(match - 1500, match + 500));
