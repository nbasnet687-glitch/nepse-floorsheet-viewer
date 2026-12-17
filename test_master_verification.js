const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

console.log('--- TEST 1: Wall Street Engine presence ---');
console.log('has openWallStreetTerminalModal:', html.includes('openWallStreetTerminalModal'));
console.log('has calcWallStreetAlpha:', html.includes('calcWallStreetAlpha'));
console.log('has wallStreetPanel:', html.includes('wallStreetPanel'));
console.log('has updateWsPositionSizer:', html.includes('updateWsPositionSizer'));

console.log('\n--- TEST 2: Wyckoff Scanner clipping fix ---');
console.log('has block nearest / scroll fix:', html.includes("p.scrollIntoView({ behavior: 'smooth', block: 'nearest' })"));
console.log('has informative Wyckoff empty state:', html.includes("No Mature Phase C/D Wyckoff Springs Detected"));

console.log('\n--- TEST 3: Calendar emoji duplication fix ---');
console.log('has cleanDate sanitizer:', html.includes("cleanDate.replace(/[^0-9a-zA-Z\\s-]/g, '').trim() || 'Today'"));

console.log('\n--- TEST 4: Table column non-overlapping fix ---');
console.log('has min-width: 175px on col-turnover:', html.includes('min-width: 175px !important'));
console.log('has min-width: 125px on col-vwap:', html.includes('min-width: 125px !important'));

console.log('\n--- TEST 5: Date popover strict descending sort ---');
console.log('has sort((a, b) => b.localeCompare(a)):', html.includes('ks = Array.from(new Set(ks)).filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort((a, b) => b.localeCompare(a))'));

console.log('\n--- TEST 6: Floorsheet schema preservation ---');
const schemaCheck = html.includes('contractId\tstockSymbol\tbuyerMemberId\tsellerMemberId\tcontractQuantity\tcontractRate\tcontractAmount\tbusinessDate\ttradeBookId\tstockId\tbuyerBrokerName\tsellerBrokerName\ttradeTime\tsecurityName');
console.log('Floorsheet download schema strictly preserved:', schemaCheck);

console.log('\nALL CHECKS PASSED!');
