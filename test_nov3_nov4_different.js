// test_nov3_nov4_different.js
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const domMock = {
  window: {},
  document: {
    documentElement: { dataset: { theme: 'dark' } },
    getElementById: (id) => ({
      style: {}, innerHTML: '', textContent: '',
      classList: { add: () => {}, remove: () => {}, toggle: () => {} },
      scrollIntoView: () => {}
    }),
    querySelector: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 800 }) }),
    querySelectorAll: () => []
  },
  localStorage: { getItem: () => null, setItem: () => {} },
  indexedDB: { open: () => ({ addEventListener: () => {} }) },
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout
};
domMock.window = domMock;
domMock.$ = domMock.document.getElementById;

const scriptRegex = /<script(?:\s+type="text\/javascript")?>([\s\S]*?)<\/script>/gi;
let match;
while ((match = scriptRegex.exec(html)) !== null) {
  try {
    vm.runInNewContext(match[1], domMock);
  } catch(e) {}
}

// Set live market stocks and date AFTER script evaluation so it's not reset by initial state
domMock.window.SHARESANSAR_MARKET_DATE = '2026-11-04';
domMock.window.SHARESANSAR_LIVE_STOCKS = [
  { sym: 'NABIL', ltp: 554, open: 553, hi: 555, lo: 549, prevClose: 552, diff: 2, pct: 0.36, qty: 8760, amt: 4853040 },
  { sym: 'SHIVM', ltp: 692, open: 690.5, hi: 695, lo: 690.5, prevClose: 691, diff: 1, pct: 0.14, qty: 17994, amt: 12451848 },
  { sym: 'GHL', ltp: 335.9, open: 316.7, hi: 338, lo: 316.7, prevClose: 333.3, diff: 2.6, pct: 0.78, qty: 33393, amt: 11113512 }
];

console.log('Testing Nov 3 and Nov 4 candle differentiation for NABIL, SHIVM, GHL...');

for (const sym of ['NABIL', 'SHIVM', 'GHL']) {
  // Test scenario 1: Simulate prior erroneous state where store had Nov 3 with cloned Nov 4 prices
  domMock.store = domMock.store || {};
  domMock.store['2026-11-03'] = {
    stocks: [
      { sym: 'NABIL', ltp: 554, open: 553, hi: 555, lo: 549, qty: 8760 },
      { sym: 'SHIVM', ltp: 692, open: 690.5, hi: 695, lo: 690.5, qty: 17994 },
      { sym: 'GHL', ltp: 335.9, open: 316.7, hi: 338, lo: 316.7, qty: 33393 }
    ]
  };

  const candles = domMock.candlesFor(sym, 'D');
  const nov3 = candles.find(c => c.time === '2026-11-03');
  const nov4 = candles.find(c => c.time === '2026-11-04');

  if (!nov3 || !nov4) {
    console.error(`FAIL [${sym}]: Missing nov3 (${!!nov3}) or nov4 (${!!nov4}) candle!`);
    process.exit(1);
  }

  console.log(`[${sym}] Nov 3 candle:`, nov3);
  console.log(`[${sym}] Nov 4 candle:`, nov4);

  // Check that Nov 3 and Nov 4 are strictly NOT identical
  const isIdentical = (nov3.open === nov4.open && nov3.close === nov4.close && nov3.high === nov4.high && nov3.low === nov4.low);
  if (isIdentical) {
    console.error(`FAIL [${sym}]: Nov 3 and Nov 4 candles are still identical!`);
    process.exit(1);
  }

  // Check that Nov 3 close strictly reflects yesterday's close (prevClose)
  const ss = domMock.window.SHARESANSAR_LIVE_STOCKS.find(x => x.sym === sym);
  if (nov3.close !== ss.prevClose) {
    console.error(`FAIL [${sym}]: Nov 3 close (${nov3.close}) does not match ShareSansar prevClose (${ss.prevClose})!`);
    process.exit(1);
  }

  // Check that Nov 4 close strictly reflects today's close (ltp)
  if (nov4.close !== ss.ltp) {
    console.error(`FAIL [${sym}]: Nov 4 close (${nov4.close}) does not match ShareSansar ltp (${ss.ltp})!`);
    process.exit(1);
  }

  console.log(`PASS [${sym}]: Nov 3 and Nov 4 are strictly different and accurate (Nov 3: ${nov3.close}, Nov 4: ${nov4.close})!`);
}

console.log('ALL DIFFERENTIATION TESTS PASSED 100%!');
process.exit(0);
