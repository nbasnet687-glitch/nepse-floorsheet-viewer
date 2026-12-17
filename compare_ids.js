const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const startIdx = html.indexOf('const TV_FUNCTIONS_CATALOG = [');
const endIdx = html.indexOf('];', startIdx);
console.log('Start:', startIdx, 'End:', endIdx, 'Length:', endIdx - startIdx);
const catalogStr = html.substring(startIdx, endIdx + 2);
const ids = [];
const re = /id:\s*['"]([a-zA-Z0-9_]+)['"]/g;
let m;
while ((m = re.exec(catalogStr)) !== null) {
  ids.push(m[1]);
}
console.log('Total catalog IDs found:', ids.length, ids);
