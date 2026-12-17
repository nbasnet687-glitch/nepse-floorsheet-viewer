const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

const idx = html.indexOf('function setSigTab');
console.log(html.substring(idx - 1000, idx + 1000));
