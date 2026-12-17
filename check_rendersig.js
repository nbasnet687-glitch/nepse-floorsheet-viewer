const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

const idx = html.indexOf('function renderSig');
if (idx !== -1) {
  console.log(html.substring(idx, idx + 2000));
} else {
  console.log('function renderSig not found');
}
