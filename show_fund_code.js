const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const idx = html.indexOf('function auditCompanyFundamentals');
console.log('auditCompanyFundamentals at:', idx);
if (idx !== -1) {
  console.log(html.slice(idx - 100, idx + 2500));
}

// Also search for COMPANY_FUNDAMENTALS or dividend database
const regex = /(COMPANY_FUNDAMENTALS|NEPSE_DIVIDENDS|DIVIDEND_HISTORY|FUNDAMENTAL_DB)[\s\S]{0,300}/gi;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('--- DB Match ---');
  console.log(m[0].slice(0, 200));
}
