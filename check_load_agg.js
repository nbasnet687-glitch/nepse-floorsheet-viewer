const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('const rs=G[date],stocks=aggregate(rs)');
console.log(html.substring(idx - 100, idx + 1500));
