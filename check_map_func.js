const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = 2419533;
const funcStart = html.lastIndexOf('function ', idx);
console.log('Function start at', funcStart);
console.log(html.substring(funcStart, funcStart + 1200));
