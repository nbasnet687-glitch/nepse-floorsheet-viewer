const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /prevClose|yesterday|yday/gi;
let m;
const matches = [];
while ((m = regex.exec(html)) !== null) {
  matches.push({ term: m[0], idx: m.index });
}
console.log('Matches for prevClose/yesterday:', matches.length);
matches.slice(0, 10).forEach(x => {
  console.log(x.term, 'at', x.idx, ':', html.substring(Math.max(0, x.idx - 60), Math.min(html.length, x.idx + 120)));
});
