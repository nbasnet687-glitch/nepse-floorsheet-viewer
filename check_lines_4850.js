const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');
const lines = html.split('\n');
console.log(lines.slice(4850, 4875).join('\n'));
