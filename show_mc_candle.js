const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /MC\.addCandlestickSeries[\s\S]{0,400}/g;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('Match at', m.index, ':');
  console.log(m[0]);
}
