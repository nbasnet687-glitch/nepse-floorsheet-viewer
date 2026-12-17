const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');
const start = html.indexOf('tv-terminal-mode');
if (start !== -1) {
  console.log('Found tv-terminal-mode at', start);
  console.log(html.slice(start - 20, start + 1500));
} else {
  console.log('tv-terminal-mode not found');
}
