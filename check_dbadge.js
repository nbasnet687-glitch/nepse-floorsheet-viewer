const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /dateBadge/g;
let m;
while ((m = regex.exec(html)) !== null) {
  const start = Math.max(0, m.index - 50);
  const end = Math.min(html.length, m.index + 100);
  console.log('--- dateBadge match at', m.index, '---');
  console.log(html.substring(start, end));
}
