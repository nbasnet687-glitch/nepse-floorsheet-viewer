const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function lineData(');
if (idx !== -1) {
  console.log(html.slice(idx, idx + 400));
} else {
  const idx2 = html.indexOf('const lineData=');
  console.log(html.slice(idx2, idx2 + 400));
}
