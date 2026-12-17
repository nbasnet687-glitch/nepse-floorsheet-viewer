const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function auditCompanyFundamentals');
const idxEnd = html.indexOf('<!-- 3. REAL-TIME BUY ALERTS AI -->', idx);
console.log(html.slice(idx + 1800, idxEnd));
