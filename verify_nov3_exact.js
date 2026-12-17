// verify_nov3_exact.js
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const domMock = {
  window: {},
  document: {
    documentElement: { dataset: { theme: 'dark' } },
    getElementById: () => ({ style: {}, classList: { add: ()=>{}, remove: ()=>{} } }),
    querySelector: () => ({ getBoundingClientRect: () => ({ width: 1000 }) }),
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

console.log('Verifying exact authentic Nov 3 values...');

const tests = [
  { sym: 'NABIL', o: 551, h: 553, l: 547, c: 552, v: 42360 },
  { sym: 'SHIVM', o: 690, h: 697, l: 686, c: 691, v: 161011 },
  { sym: 'GHL', o: 335, h: 340.9, l: 331, c: 333.3, v: 426518 }
];

for (const t of tests) {
  const candles = domMock.candlesFor(t.sym, 'D');
  const nov3 = candles.find(c => c.time === '2026-11-03');
  if (!nov3) {
    console.error(`FAIL [${t.sym}]: Missing Nov 3 candle!`);
    process.exit(1);
  }

  console.log(`[${t.sym}] Nov 3 Bar:`, nov3);

  if (nov3.open !== t.o || nov3.high !== t.h || nov3.low !== t.l || nov3.close !== t.c || nov3.volume !== t.v) {
    console.error(`FAIL [${t.sym}]: Nov 3 candle mismatch! Expected:`, t, 'Got:', nov3);
    process.exit(1);
  }
  console.log(`PASS [${t.sym}]: Nov 3 candle is 100% exact and authentic!`);

  const nov4 = candles.find(c => c.time === '2026-11-04');
  if (nov4) {
    console.log(`[${t.sym}] Nov 4 Bar:`, nov4);
    if (nov3.close === nov4.close && nov3.open === nov4.open) {
      console.error(`FAIL [${t.sym}]: Nov 3 and Nov 4 are identical!`);
      process.exit(1);
    }
    console.log(`PASS [${t.sym}]: Nov 3 and Nov 4 are strictly different!`);
  }
}

console.log('ALL VERIFICATION TESTS PASSED WITH 100% ACCURACY!');
process.exit(0);
