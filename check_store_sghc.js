const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const sIdx = html.indexOf("store['2026-11-04']");
const eIdx = html.indexOf(";\n  }", sIdx);
const storeNov4Text = html.substring(sIdx, eIdx);

const sghcIdx = storeNov4Text.indexOf('SGHC');
console.log('SGHC in store[2026-11-04]:');
console.log(storeNov4Text.substring(sghcIdx - 20, sghcIdx + 200));

const gcilIdx = storeNov4Text.indexOf('GCIL');
console.log('GCIL in store[2026-11-04]:');
console.log(storeNov4Text.substring(gcilIdx - 20, gcilIdx + 200));
