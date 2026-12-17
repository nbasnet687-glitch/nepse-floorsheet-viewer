const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /📅[\s\S]{0,30}📅/g;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('Double calendar in html:', m[0]);
}

// Check where remixActiveDateBadge is set with innerHTML or textContent
const regex2 = /remixActiveDateBadge[^=;]*=[^;]*/g;
while ((m = regex2.exec(html)) !== null) {
  console.log('Setter:', m[0]);
}
