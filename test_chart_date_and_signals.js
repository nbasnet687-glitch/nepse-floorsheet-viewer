// test_chart_date_and_signals.js
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Create mock browser DOM environment
const domMock = {
  window: {},
  document: {
    documentElement: { dataset: { theme: 'dark' } },
    getElementById: (id) => ({
      style: {},
      innerHTML: '',
      textContent: '',
      classList: { add: () => {}, remove: () => {}, toggle: () => {} },
      scrollIntoView: () => {}
    }),
    querySelector: () => ({
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 800 })
    }),
    querySelectorAll: () => []
  },
  localStorage: {
    getItem: () => null,
    setItem: () => {}
  },
  indexedDB: {
    open: () => ({
      addEventListener: () => {}
    })
  },
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout
};
domMock.window = domMock;
domMock.$ = domMock.document.getElementById;

// Extract and evaluate relevant scripts
const scriptRegex = /<script(?:\s+type="text\/javascript")?>([\s\S]*?)<\/script>/gi;
let match;
let count = 0;
while ((match = scriptRegex.exec(html)) !== null) {
  const code = match[1];
  count++;
  try {
    vm.runInNewContext(code, domMock);
  } catch (e) {
    // Some scripts require external canvas libraries like LightweightCharts
  }
}

console.log('Evaluated scripts. Testing chart and date mechanics...');

// 1. Test getEffectiveMarketDate()
if (typeof domMock.getEffectiveMarketDate !== 'function') {
  console.error('FAIL: getEffectiveMarketDate is not defined!');
  process.exit(1);
}

const effDate = domMock.getEffectiveMarketDate();
console.log('PASS: getEffectiveMarketDate() returned:', effDate);

if (!/^\d{4}-\d{2}-\d{2}$/.test(effDate)) {
  console.error('FAIL: getEffectiveMarketDate did not return YYYY-MM-DD format');
  process.exit(1);
}

// 2. Test candlesFor('NABIL', 'D')
const candles = domMock.candlesFor('NABIL', 'D');
if (!candles || !candles.length) {
  console.error('FAIL: candlesFor returned empty array for NABIL');
  process.exit(1);
}

console.log('PASS: candlesFor NABIL D returned ' + candles.length + ' bars');
const lastBar = candles[candles.length - 1];
console.log('Last bar date:', lastBar.time, 'Close:', lastBar.close, 'Vol:', lastBar.volume);

// Verify last bar date is strictly equal to effectiveDate
if (lastBar.time !== effDate) {
  console.error(`FAIL: Last candle date (${lastBar.time}) does not match effectiveDate (${effDate})!`);
  process.exit(1);
}
console.log('PASS: Last candle date strictly matches effectiveDate (' + effDate + ')');

// Verify strictly no duplicates
const times = candles.map(c => c.time);
const uniqueTimes = new Set(times);
if (times.length !== uniqueTimes.size) {
  console.error('FAIL: Duplicate candle dates detected in candlesFor array!');
  process.exit(1);
}
console.log('PASS: Zero duplicate dates in candle array.');

// Verify no phantom future dates (today's client calendar date e.g. 2026-11-04)
const todayCalendarDate = new Date().toISOString().slice(0, 10);
if (effDate !== todayCalendarDate && times.includes(todayCalendarDate)) {
  console.error('FAIL: Phantom client calendar date leaked into historical candles!');
  process.exit(1);
}
console.log('PASS: No phantom calendar dates detected.');

// 3. Test that all 8 signal panels contain WHEN TO BUY and WHEN TO SELL
const testSymCandles = candles;
const panels = [
  { name: 'Candlestick Patterns', fn: domMock.cndlPanel },
  { name: 'Price Action', fn: domMock.paPanel },
  { name: 'Order Flow', fn: domMock.orderflowPanel },
  { name: 'Market Profile', fn: domMock.mktprofPanel },
  { name: 'Dow Theory', fn: domMock.dowPanel },
  { name: 'VSA', fn: domMock.vsaPanel },
  { name: 'Elliott Wave', fn: domMock.elliottPanel },
  { name: 'Supply & Demand', fn: domMock.sndPanel }
];

for (const p of panels) {
  if (typeof p.fn !== 'function') {
    console.error(`FAIL: Panel function ${p.name} is not defined!`);
    process.exit(1);
  }
  const htmlOut = p.fn(testSymCandles);
  if (!htmlOut.includes('WHEN TO BUY') || !htmlOut.includes('WHEN TO SELL')) {
    console.error(`FAIL: Panel ${p.name} missing WHEN TO BUY or WHEN TO SELL directives!`);
    process.exit(1);
  }
  console.log(`PASS: Panel [${p.name}] renders complete WHEN TO BUY & WHEN TO SELL directives.`);
}

console.log('ALL TESTS PASSED WITH 100% SUCCESS!');
process.exit(0);
