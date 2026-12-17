const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

function showDef(name) {
  const idx = html.indexOf('function ' + name);
  if (idx !== -1) {
    console.log('=== ' + name + ' ===');
    console.log(html.slice(idx, idx + 1200));
  } else {
    console.log(name + ' not found');
  }
}

showDef('openChart');
showDef('openTvModal');
showDef('closeChart');
