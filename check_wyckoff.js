const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const match = html.indexOf('Wyckoff scanner – accumulation / distribution');
console.log('Match at', match);
console.log(html.substring(match - 300, match + 600));
