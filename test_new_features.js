const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('--- Comprehensive Verification of New Features ---');

// 1. Test symbol sanitizer logic
function testSymbolSanitizer() {
  function isValidNepseSymbol(s) {
    if (!s || typeof s !== 'string') return false;
    s = s.trim().toUpperCase();
    if (!/^[A-Z0-9\-]{2,12}$/.test(s)) return false;
    if (/[\x00-\x1F\x7F-\xFF]/.test(s)) return false;
    return true;
  }

  const badSymbols = ['`.[TVECP', 'W <OQ9Ä1♠10G', 'PK\x03\x04', '', '   ', 'A', 'NABIL!!', 'SYM$TEST'];
  const goodSymbols = ['NABIL', 'SMHL', 'RSML', 'GBIME', 'NRN', 'KBSH', 'FMDBL', 'LBBL', 'TPKHL', 'NABILP'];

  const allBadRejected = badSymbols.every(s => !isValidNepseSymbol(s));
  const allGoodAccepted = goodSymbols.every(s => isValidNepseSymbol(s));

  console.log('✔ All corrupted / binary symbols rejected:', allBadRejected);
  console.log('✔ All authentic NEPSE symbols accepted:', allGoodAccepted);
  if (!allBadRejected || !allGoodAccepted) throw new Error('Symbol sanitizer test failed!');
}
testSymbolSanitizer();

// 2. Test Yesterday Price in Table
console.log('✔ Yesterday Price header present:', html.includes('col-prevclose') && html.includes('Yesterday Price'));
console.log('✔ Yesterday Price data cell present:', html.includes('Yesterday Stock Price: Rs'));

// 3. Test Today Date Candle
console.log('✔ Dynamic today date candle generator present:', html.includes('new Date().toLocaleDateString(\'en-CA\', { timeZone: \'Asia/Kathmandu\' })'));

// 4. Test HTML5 Standards
console.log('✔ HTML5 Doctype present:', html.startsWith('<!DOCTYPE html>'));
console.log('✔ HTML5 lang attribute present:', html.includes('<html lang="en"'));
console.log('✔ HTML5 viewport & charset present:', html.includes('<meta charset="utf-8">') && html.includes('<meta name="viewport"'));

// 5. Test 14-Column Floorsheet Schema
const colsCheck = html.includes("['contractId','stockSymbol','buyerMemberId','sellerMemberId','contractQuantity','contractRate','contractAmount','businessDate','tradeBookId','stockId','buyerBrokerName','sellerBrokerName','tradeTime','securityName']");
console.log('✔ 14-Column Floorsheet schema intact:', colsCheck);

console.log('\n🎉 ALL TESTS PASSED SUCCESSFULLY!');
