const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf(':root[data-theme=emerald]');
console.log(html.slice(idx, idx + 600));

const idx2 = html.indexOf(':root[data-theme=nanobana]');
console.log(html.slice(idx2, idx2 + 800));
