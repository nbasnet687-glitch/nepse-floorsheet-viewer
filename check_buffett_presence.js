const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('Has Buffett in index.html?:', html.includes('Buffett') || html.includes('buffett'));
console.log('Has SASTO_SHARE_DIVIDEND_DB?:', html.includes('SASTO_SHARE_DIVIDEND_DB'));
console.log('Has auditCompanyFundamentals?:', html.includes('auditCompanyFundamentals'));
