const fs = require('fs');
const content = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('Includes id="tw"?', content.includes('id="tw"'));
console.log('Includes id="drop"?', content.includes('id="drop"'));
console.log('Includes id="tbl"?', content.includes('id="tbl"'));
