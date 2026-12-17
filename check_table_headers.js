const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

const target = 'HORIZONTAL SCALE';
let pos = html.indexOf(target);
console.log('HORIZONTAL SCALE found at:', pos);
if (pos !== -1) {
  console.log(html.substring(pos - 200, pos + 1000));
}

const target2 = '7D TREND';
let pos2 = html.indexOf(target2);
console.log('7D TREND found at:', pos2);
if (pos2 !== -1) {
  console.log(html.substring(pos2 - 200, pos2 + 1000));
}
