const fs = require('fs');
const content = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\apply_date_access_and_detective_fix.js', 'utf8');

const idx = content.indexOf('Fix Wyckoff Scanner Top Clipping');
console.log(content.substring(idx - 50, idx + 800));
