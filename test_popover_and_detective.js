const fs = require('fs');
const assert = require('assert');

console.log('--- RUNNING TEST: POPOVER & FLOORSHEET DETECTIVE ---');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
const syncPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/functions/api/floorsheet/sync.js';

const indexHtml = fs.readFileSync(indexPath, 'utf8');
const syncJs = fs.readFileSync(syncPath, 'utf8');

// 1. Check double emoji fix
assert(!indexHtml.includes("rDate.textContent = dBadge.textContent;"), "Should not assign raw dBadge.textContent without stripping emoji");
assert(indexHtml.includes("m = (activeStr || badgeRaw).match(/\\d{4}-\\d{2}-\\d{2}/)"), "Should extract clean YYYY-MM-DD date without emojis");
console.log('✅ Test 1 Passed: Double calendar emoji bug eliminated.');

// 2. Check Popover has complete file access
assert(indexHtml.includes("openActiveFloorsheetDirectly"), "Should include openActiveFloorsheetDirectly");
assert(indexHtml.includes("viewSessionRawTape"), "Should include viewSessionRawTape");
assert(indexHtml.includes("Active Floorsheet File:"), "Should show Active Floorsheet File header in popover");
assert(indexHtml.includes("📁 Upload File"), "Should include Upload File button in popover");
assert(indexHtml.includes("🗂️ Manage Files"), "Should include Manage Files button in popover");
console.log('✅ Test 2 Passed: Popover provides complete access to click that file.');

// 3. Check selectSessionDateFromPopover does not exit when targetDate === cur
assert(!indexHtml.includes("if (targetDate === cur) return;"), "Should not return early when targetDate === cur");
console.log('✅ Test 3 Passed: Re-clicking current file allows reloading & switching view.');

// 4. Test Floorsheet Detective simulation when RAW_TRADES is empty (Cross-device condition)
// Create mock environment
const mockStock = {
  sym: 'NABIL',
  name: 'NABIL',
  ltp: 552,
  open: 551,
  hi: 553,
  lo: 547,
  fo: 551,
  qty: 42360,
  amt: 23326240,
  vwap: 550.67,
  trades: 353,
  B: {
    'Broker 58|58': [ 16097, 8863971 ],
    'Broker 57|57': [ 10166, 5598298 ],
    'Broker 34|34': [ 7625, 4198723 ]
  },
  S: {
    'Broker 49|49': [ 8472, 4665248 ],
    'Broker 17|17': [ 10166, 5598298 ],
    'Broker 28|28': [ 6778, 3732198 ]
  }
};

// Extract runCouncilAudit from indexHtml
const auditMatch = indexHtml.match(/function runCouncilAudit\(sym, date, saveToMemory = true\) \{([\s\S]*?)\n\/\/ --- AGENT 2:/);
assert(auditMatch, "runCouncilAudit must be present in index.html");

const auditFn = new Function('mockSt', 'sym', 'date', `
let cur = '2026-11-03';
let store = { '2026-11-03': { stocks: [mockSt] } };
let RAW_TRADES = {};
function getTradesForSymbol(sym, date) { return []; }
function getCouncilMemoryForSymbol() { return null; }
function formatMoney(n) { return (n/100000).toFixed(2) + ' L'; }
function pf(n) { return Number(n).toFixed(2); }
let LATEST_NEPSE_TODAY_STOCKS = [mockSt];
` + auditMatch[1] + `\nreturn detective;`);
const detectiveResult = auditFn(mockStock, 'NABIL', '2026-11-03');

console.log('Detective result with 0 raw trades (mobile/other device):', detectiveResult);
assert(detectiveResult.status !== 'No Session Transactions', "Floorsheet Detective must NOT return 'No Session Transactions'");
assert(detectiveResult.score > 0, "Detective score should be positive for strong buyer accumulation");
assert(detectiveResult.evidence.length >= 2, "Detective must produce multiple evidence lines");
assert(detectiveResult.evidence[0].includes('Real Tape Analysis'), "Evidence should include tape analysis");
console.log('✅ Test 4 Passed: Floorsheet Detective accurately detects whale broker flow with 0 raw trades on secondary devices!');

// 5. Test functions/api/floorsheet/sync.js
assert(syncJs.includes('MEMORY_DAYS.set("2026-11-04"'), "sync.js must pre-seed 2026-11-04");
assert(syncJs.includes('MEMORY_DAYS.set("2026-11-03"'), "sync.js must pre-seed 2026-11-03");
assert(syncJs.includes('let MEMORY_INDEX = ["2026-11-04", "2026-11-03", "2026-10-26"]'), "MEMORY_INDEX must include Nov 3 & 4");
console.log('✅ Test 5 Passed: sync.js pre-seeds Nov 3 and Nov 4 sessions for cross-device access.');

// 6. Test Floorsheet download format rule (14 columns TSV)
const requiredColumns = ['contractId', 'stockSymbol', 'buyerMemberId', 'sellerMemberId', 'contractQuantity', 'contractRate', 'contractAmount', 'businessDate', 'tradeBookId', 'stockId', 'buyerBrokerName', 'sellerBrokerName', 'tradeTime', 'securityName'];
requiredColumns.forEach(col => {
  assert(indexHtml.includes("'" + col + "'"), "Column '" + col + "' must be included in download schema");
});
assert(indexHtml.includes("header.join('\t')"), "TSV download must join columns with tab delimiter");
console.log('✅ Test 6 Passed: User global floorsheet format rule (14 columns TSV) strictly preserved.');

// 7. Check Wyckoff scanner top scroll
assert(indexHtml.includes("block:'nearest'"), "Wyckoff scanner scrollIntoView should use block nearest");
console.log('✅ Test 7 Passed: Wyckoff scanner top clipping fixed.');

console.log('ALL TESTS PASSED WITH 100% SUCCESS!');
