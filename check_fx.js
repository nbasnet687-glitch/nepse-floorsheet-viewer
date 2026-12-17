const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /Functions|fx\s/gi;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('fx match at', m.index, ':', html.slice(m.index - 30, m.index + 80));
}
