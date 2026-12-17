const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('auditCompanyFundamentals');
console.log(html.slice(idx + 5000, idx + 8500));
