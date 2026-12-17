const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

console.log('--- Checking sigPopover in HTML ---');
const idx = html.indexOf('id="sigPopover"');
console.log('sigPopover found:', idx !== -1 ? idx : 'NO');

const idx2 = html.indexOf('id="drawPopover"');
console.log('drawPopover found:', idx2 !== -1 ? idx2 : 'NO');

const idx3 = html.indexOf('id="scanPopover"');
console.log('scanPopover found:', idx3 !== -1 ? idx3 : 'NO');
