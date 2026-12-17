const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf("textContent = currentPick ? '📅 ' + currentPick : ''");
console.log(html.slice(idx - 400, idx + 200));
