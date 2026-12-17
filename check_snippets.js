const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const sIdx = html.indexOf('tvSymBtn');
if (sIdx !== -1) {
  console.log('tvSymBtn context:');
  console.log(html.slice(sIdx - 50, sIdx + 250));
}

const cIdx = html.indexOf("toggleTvRightDrawer('calendar')");
if (cIdx !== -1) {
  console.log('calendar context:');
  console.log(html.slice(cIdx - 50, cIdx + 250));
}
