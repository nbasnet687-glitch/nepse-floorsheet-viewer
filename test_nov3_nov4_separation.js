const fs = require('fs');
const assert = require('assert');

console.log('--- STARTING VERIFICATION TEST ---');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Test 1: Check OFFICIAL_20261104_CANDLES in index.html
const candleMatch = html.match(/const OFFICIAL_20261104_CANDLES = (\{[\s\S]*?\});/);
assert(candleMatch, 'OFFICIAL_20261104_CANDLES must exist');
const officialCandles = JSON.parse(candleMatch[1]);

console.log('Checking Official Nov 4 Candles:');
assert.deepStrictEqual(officialCandles['NABIL'], [553, 555, 549, 550, 36142], 'NABIL Nov 4 candle');
assert.deepStrictEqual(officialCandles['SHIVM'], [690.5, 695.9, 684, 685, 197190], 'SHIVM Nov 4 candle');
assert.deepStrictEqual(officialCandles['HRL'], [490, 550, 490, 534, 675041], 'HRL Nov 4 candle');
assert.deepStrictEqual(officialCandles['CIT'], [1725, 1740, 1718, 1718, 4778], 'CIT Nov 4 candle');
console.log('✔ Test 1 Passed: Official Nov 4 Candles verified for all major tickers');

// Test 2: Check store['2026-11-04']
const storeNov4Match = html.match(/store\['2026-11-04'\] = (\{[\s\S]*?\});\n/);
assert(storeNov4Match, 'store[2026-11-04] must exist');
const storeNov4 = JSON.parse(storeNov4Match[1]);
const nabilNov4 = storeNov4.stocks.find(s => s.sym === 'NABIL');
const shivmNov4 = storeNov4.stocks.find(s => s.sym === 'SHIVM');
const hrlNov4 = storeNov4.stocks.find(s => s.sym === 'HRL');

assert.strictEqual(nabilNov4.ltp, 550);
assert.strictEqual(nabilNov4.fo, 552); // Nov 3 close
assert.strictEqual(nabilNov4.diff, -2);
assert.strictEqual(shivmNov4.ltp, 685);
assert.strictEqual(shivmNov4.fo, 691); // Nov 3 close
assert.strictEqual(shivmNov4.diff, -6);
assert.strictEqual(hrlNov4.ltp, 534);
assert.strictEqual(hrlNov4.fo, 479); // Nov 3 close
assert.strictEqual(hrlNov4.diff, 55);
console.log('✔ Test 2 Passed: store[2026-11-04] LTPs and prevClose values verified');

// Test 3: Check Topbar Date Badge - no duplicate calendar icon
assert(html.includes('id="remixActiveDateBadge">Today</span>'), 'remixActiveDateBadge HTML must exist');
assert(html.includes('(typeof cur === \'string\' && cur) ? cur : \'\''), 'remixActiveDateBadge interval sanitization must be present');
assert(html.includes("match(/\\d{4}-\\d{2}-\\d{2}/)"), 'remixActiveDateBadge must extract pure YYYY-MM-DD');
console.log('✔ Test 3 Passed: remixActiveDateBadge sanitization verified');

// Test 4: Check cscan DOM position before #mc
const cscanIdx = html.indexOf('id="cscan"');
const mcIdx = html.indexOf('id="mc"');
assert(cscanIdx !== -1, 'id="cscan" must exist');
assert(mcIdx !== -1, 'id="mc" must exist');
assert(cscanIdx < mcIdx, 'id="cscan" must appear BEFORE id="mc" in the DOM so it is never squished at the bottom');
console.log('✔ Test 4 Passed: id="cscan" is positioned before id="mc"');

// Test 5: Check Strict Nov 3 isolation in candlesFor
assert(html.includes("liveTargetDate !== '2026-11-03'"), 'Strict isolation: live market must never overwrite Nov 3');
assert(html.includes("cur !== '2026-11-03' || !store['2026-11-03']"), 'selectSessionDateFromPopover must never overwrite Nov 3');
console.log('✔ Test 5 Passed: Strict Nov 3 file isolation verified');

console.log('--- ALL TESTS PASSED SUCCESSFULLY! ---');
