const fs = require('fs');
const f = fs.readFileSync('floorsheet_viewer.html', 'utf8');
const marker = '/* ===== CUSTOM INDICATOR STUDIO REGISTRATION & STORAGE ===== */';
const idx = f.indexOf(marker);
console.log('Marker index:', idx);
console.log('500 chars before marker:');
console.log(f.slice(idx - 500, idx));
