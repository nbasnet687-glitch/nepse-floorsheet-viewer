const fs = require('fs');

['C:/Users/nbasn/Desktop/floorsheet-viewer/index.html',
 'C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js',
 'C:/Users/nbasn/Desktop/floorsheet-viewer/floorsheet_viewer.html'].forEach(f => {
  if (!fs.existsSync(f)) return;
  const content = fs.readFileSync(f, 'utf8');
  let m, re = /remixActiveDateBadge/g;
  let count = 0;
  while ((m = re.exec(content)) !== null) count++;
  console.log(f, 'has', count, 'occurrences of remixActiveDateBadge');
});
