const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const sIdx = html.indexOf('async function load(');
console.log(html.substring(sIdx + 7000, sIdx + 11000));
