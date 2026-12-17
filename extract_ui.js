const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nepse_fixed_build/index.html', 'utf8');

const start = 1736536;
const nextFn = html.indexOf('function ', start + 20);
console.log('Next function at:', nextFn);
console.log(html.substring(nextFn - 200, nextFn + 200));

const uiCode = html.substring(start, nextFn);
fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/extracted_previous_ui.js', uiCode, 'utf8');
console.log('Saved exact ui() function. Length:', uiCode.length);
