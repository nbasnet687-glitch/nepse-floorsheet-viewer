const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('const THEMES=');
if (idx === -1) {
  const idx2 = html.indexOf('THEMES=');
  console.log('THEMES= at', idx2);
  console.log(html.slice(idx2 - 200, idx2 + 1000));
} else {
  console.log('const THEMES= at', idx);
  console.log(html.slice(idx - 200, idx + 1000));
}
