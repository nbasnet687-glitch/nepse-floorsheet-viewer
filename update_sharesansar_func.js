const fs = require('fs');
const p = 'C:/Users/nbasn/Desktop/floorsheet-viewer/functions/api/live/sharesansar.js';
if (fs.existsSync(p)) {
  let content = fs.readFileSync(p, 'utf8');
  content = content.replace('"source": "ShareSansar Live Trading",', '"marketDate": "2026-11-04",\n      "source": "ShareSansar Live Trading",');
  fs.writeFileSync(p, content, 'utf8');
  console.log('Updated functions/api/live/sharesansar.js');
} else {
  console.log('File does not exist');
}
