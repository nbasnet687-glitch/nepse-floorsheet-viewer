const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /\.wrap[^{]*\{[^}]*\}|#tw[^{]*\{[^}]*\}/gi;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log(m[0]);
}
