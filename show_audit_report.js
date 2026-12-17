const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function auditCompanyFundamentals');
console.log(html.slice(idx + 1500, idx + 4500));
