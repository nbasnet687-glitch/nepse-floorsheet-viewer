const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('id="nepseDatePickerPopover"');
console.log('nepseDatePickerPopover at', idx);
console.log(html.substring(idx - 100, idx + 1000));
