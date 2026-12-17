const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');
const lines = html.split('\n');
console.log('--- 10050-10065 ---');
console.log(lines.slice(10048, 10065).join('\n'));
console.log('--- 36400-36415 ---');
console.log(lines.slice(36398, 36415).join('\n'));
