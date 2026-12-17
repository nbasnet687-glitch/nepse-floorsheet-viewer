const fs = require('fs');
const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/apply_buffett_and_chart_fixes.js', 'utf8');

const regex = /(?:dividend|buffett|dps)/gi;
let m;
const matches = [];
while ((m = regex.exec(code)) !== null) {
  matches.push({ term: m[0], idx: m.index });
}
console.log('Matches:', matches.slice(0, 10));
if (matches.length) {
  console.log(code.substring(matches[0].idx - 50, matches[0].idx + 800));
}
