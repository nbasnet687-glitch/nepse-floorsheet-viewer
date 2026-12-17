const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');
const lines = html.split('\n');
console.log(lines.slice(35678, 35715).join('\n'));
