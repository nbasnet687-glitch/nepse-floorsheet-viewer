const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

function isValidNepseSymbol(s) {
  if (!s || typeof s !== 'string') return false;
  s = s.trim().toUpperCase();
  if (!/^[A-Z0-9\-\/]{2,15}$/.test(s)) return false;
  if (/[\x00-\x1F\x7F-\xFF\uFFFD]/.test(s)) return false;
  return true;
}

const symRegex = /"sym":"([^"]+)"/g;
let m;
let total = 0, bad = 0;
const badSyms = [];
while ((m = symRegex.exec(html)) !== null) {
  total++;
  const s = m[1];
  if (!isValidNepseSymbol(s)) {
    bad++;
    if (badSyms.length < 20) badSyms.push(s);
  }
}

console.log('Total symbol occurrences in index.html:', total);
console.log('Invalid/bad symbols count with updated regex:', bad);
if (bad > 0) {
  console.log('Sample bad symbols:', badSyms);
}
