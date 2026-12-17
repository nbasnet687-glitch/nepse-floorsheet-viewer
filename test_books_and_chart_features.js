const fs = require('fs');
const assert = require('assert');
const vm = require('vm');

console.log('--- Unit Testing AI Book Training & 8 Chart Features ---');

const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

// 1. Verify Both Books in DEFAULT_PRELOADED_BOOKS
assert(html.includes("id: 'book_three_skills_pruden'"), 'Hank Pruden book ID must be present');
assert(html.includes("title: 'The Three Skills of Top Trading'"), 'Hank Pruden book title must be present');
assert(html.includes("agent_pruden_three_skills"), 'Hank Pruden agent persona must be present');
assert(html.includes("Hard Invariants T1-T3"), 'Hank Pruden invariants must be present');

assert(html.includes("id: 'book_canslim_oneil'"), 'CAN SLIM book ID must be present');
assert(html.includes("title: 'CAN SLIM Checklists & Rules'"), 'CAN SLIM book title must be present');
assert(html.includes("agent_canslim_oneil"), 'CAN SLIM agent persona must be present');
assert(html.includes("Hard Invariants R1-R7"), 'CAN SLIM invariants must be present');

console.log('✓ Both books verified in DEFAULT_PRELOADED_BOOKS with agent personas and invariants.');

// 2. Verify 8 Chart Feature Functions
const features = [
  'calcCandlestickPatterns',
  'calcPriceActionStructure',
  'calcOrderFlowFootprint',
  'calcMarketProfileAMT',
  'calcDowTheory',
  'calcVSAIndicators',
  'calcElliottWave',
  'calcSupplyDemandZones'
];

features.forEach(f => {
  assert(html.includes('function ' + f + '('), `Function ${f} must be declared in index.html`);
  assert(html.includes('window.' + f + ' = ' + f), `Function ${f} must be exported to window in index.html`);
});

console.log('✓ All 8 technical calculation engines verified in index.html.');

// 3. Verify Chart UI Toggles in renderSigPopover and ui()
const sigKeys = ['cndl', 'pa', 'orderflow', 'mktprof', 'dow', 'vsa', 'elliott', 'snd'];
sigKeys.forEach(k => {
  assert(html.includes(`['${k}',`), `Key ${k} must be in renderSigPopover / ui options`);
});

console.log('✓ All 8 feature toggles verified in UI and signal popover.');

// 4. Test Execution in Sandbox
const context = {
  console,
  Math,
  Array,
  Object,
  String,
  Number,
  Date,
  window: {},
  document: {
    getElementById: () => null,
    querySelector: () => null
  }
};
vm.createContext(context);

// Extract the 8 feature script section and run it in VM
const startMarker = '// 1. Candlestick Patterns Engine';
const endMarker = 'window.calcSupplyDemandZones = calcSupplyDemandZones;';
const startIndex = html.indexOf(startMarker);
const endIndex = html.indexOf(endMarker) + endMarker.length;

assert(startIndex !== -1 && endIndex !== -1, 'Must locate 8 features code block');
const codeBlock = html.substring(startIndex, endIndex);

vm.runInContext(codeBlock, context);

// Test with synthetic candle data
const testCandles = [
  { time: '2026-11-01', open: 500, high: 510, low: 495, close: 508, volume: 10000 },
  { time: '2026-11-02', open: 508, high: 512, low: 502, close: 505, volume: 8000 },
  { time: '2026-11-03', open: 505, high: 506, low: 490, close: 504, volume: 12000 }, // Hammer
  { time: '2026-11-04', open: 504, high: 520, low: 502, close: 519, volume: 25000 }, // Bullish Marubozu
  { time: '2026-11-05', open: 519, high: 525, low: 516, close: 524, volume: 18000 },
  { time: '2026-11-06', open: 524, high: 535, low: 522, close: 532, volume: 22000 },
  { time: '2026-11-07', open: 532, high: 533, low: 515, close: 517, volume: 14000 },
  { time: '2026-11-08', open: 517, high: 528, low: 515, close: 526, volume: 15000 },
  { time: '2026-11-09', open: 526, high: 540, low: 525, close: 538, volume: 28000 },
  { time: '2026-11-10', open: 538, high: 550, low: 536, close: 548, volume: 32000 },
  { time: '2026-11-11', open: 548, high: 549, low: 535, close: 537, volume: 11000 },
  { time: '2026-11-12', open: 537, high: 560, low: 536, close: 558, volume: 38000 }
];

const cndl = context.calcCandlestickPatterns(testCandles);
assert(cndl && cndl.patterns.length > 0, 'Candlestick patterns should detect formations');

const pa = context.calcPriceActionStructure(testCandles);
assert(pa && pa.currentStructure, 'Price action structure should be computed');

const of = context.calcOrderFlowFootprint(testCandles, 'NABIL', 'D', 'ALL');
assert(of && of.footprints.length === testCandles.length, 'Order flow footprints should match candle count');

const mp = context.calcMarketProfileAMT(testCandles);
assert(mp && mp.poc > 0 && mp.vah > 0 && mp.val > 0, 'Market profile POC, VAH, VAL should be valid numbers');

const dow = context.calcDowTheory(testCandles);
assert(dow && dow.trend, 'Dow theory trend should be classified');

const vsa = context.calcVSAIndicators(testCandles);
assert(vsa && typeof vsa.score === 'number', 'VSA score should be computed');

const ew = context.calcElliottWave(testCandles);
assert(ew && ew.currentWave, 'Elliott wave should evaluate structure');

const snd = context.calcSupplyDemandZones(testCandles);
assert(snd && snd.demandZones && snd.supplyZones, 'Supply and Demand zones should be calculated');

console.log('✓ All 8 calculation functions executed properly in JS VM without errors.');
console.log('✅ ALL VERIFICATIONS PASSED 100%!');
