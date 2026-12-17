const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const sIdx = html.indexOf('async function load(');
console.log(html.substring(sIdx + 11000, sIdx + 16000));
