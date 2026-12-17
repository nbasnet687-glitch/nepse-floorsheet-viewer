const fs = require('fs');
const content = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('trades_today') || l.includes('TODAY') || l.includes('today') || l.includes('cur =') || l.includes('cur=') || l.includes('curDate') || l.includes('candlesFor')) {
    if (l.includes('cur =') || l.includes('cur=') || l.includes('trades_today') || l.includes('defaultDate') || l.includes('candlesFor(')) {
      console.log('Line ' + (i+1) + ': ' + l.slice(0, 110));
    }
  }
});
