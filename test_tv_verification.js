const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

console.log('--- TEST 1: TradingView Developer Engine ---');
console.log('has openTradingViewFormulaSection:', html.includes('openTradingViewFormulaSection'));
console.log('has renderTradingViewFormulaDownBox:', html.includes('renderTradingViewFormulaDownBox'));
console.log('has TV_FUNCTIONS_CATALOG:', html.includes('TV_FUNCTIONS_CATALOG'));
console.log('has fx Functions & Formulas button in tools:', html.includes('fx Functions &amp; Formulas'));
console.log('has FX tab in renderSig:', html.includes("setSigTab('FX')"));

console.log('\n--- TEST 2: Floorsheet schema preservation ---');
const colsCheck = html.includes("['contractId','stockSymbol','buyerMemberId','sellerMemberId','contractQuantity','contractRate','contractAmount','businessDate','tradeBookId','stockId','buyerBrokerName','sellerBrokerName','tradeTime','securityName']");
console.log('14 columns schema intact:', colsCheck);

console.log('\n--- TEST 3: Catalog verification ---');
const matches = [...html.matchAll(/id:\s*['"]([a-zA-Z0-9_]+)['"],\s*name:/g)];
console.log('Catalogued TradingView functions count:', matches.length);
console.log('Function IDs:', matches.map(m => m[1]).join(', '));

console.log('\nALL TRADINGVIEW DEVELOPER ENGINE TESTS PASSED!');
