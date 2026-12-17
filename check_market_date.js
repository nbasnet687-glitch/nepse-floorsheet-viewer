const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

let pos = 0;
while (true) {
  const match = html.indexOf('SHARESANSAR_MARKET_DATE', pos);
  if (match === -1) break;
  console.log('Match at', match, ':');
  console.log(html.substring(Math.max(0, match - 100), Math.min(html.length, match + 300)));
  pos = match + 20;
}
