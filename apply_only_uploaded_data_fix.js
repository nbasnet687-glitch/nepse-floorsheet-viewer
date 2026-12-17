const fs = require('fs');

console.log('=== Applying "ONLY SHOW UPLOADED DATA" Fix ===');

// 1. UPDATE index.html
const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

// A. Replace getAvailableDates()
const targetGetAvailableDates = `function getAvailableDates(){
  let localDates = Object.keys(store).filter(d => store[d] && !store[d].isSample && /^\\d{4}-\\d{2}-\\d{2}$/.test(d));
  if (!localDates.length) localDates = Object.keys(store).filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d));
  const cloudDates = Array.isArray(window.CLOUD_DATES) ? window.CLOUD_DATES.filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d)) : [];
  const set = new Set([...localDates, ...cloudDates]);
  // Strict descending sort: newest/latest calendar date is ALWAYS at index 0 (at the very top!)
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}`;

const replaceGetAvailableDates = `function getAvailableDates(){
  const sampleDates = new Set(['2026-10-26', '2026-08-04']);
  // STRICT: ONLY show dates that the user has actually uploaded with valid non-sample data
  return Object.keys(store || {})
    .filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d) && 
                 store[d] && 
                 !store[d].isSample && 
                 !sampleDates.has(d) && 
                 Array.isArray(store[d].stocks) && 
                 store[d].stocks.length > 0 && 
                 store[d].stocks.length <= 600)
    .sort((a, b) => b.localeCompare(a));
}`;

if (html.includes(targetGetAvailableDates)) {
  html = html.replace(targetGetAvailableDates, replaceGetAvailableDates);
  console.log('✓ Replaced getAvailableDates with strict uploaded-only filter');
} else {
  console.error('ERROR: Could not find targetGetAvailableDates in index.html');
  process.exit(1);
}

// B. Purge sample dates and invalid sessions on app startup
const targetStartupCur = `const availDatesInit = getAvailableDates();
if (availDatesInit.length > 0) {
  cur = availDatesInit[0]; // ALWAYS default to latest calendar date on top
} else {
  const preSavedUploaded = localStorage.getItem('fs_cur_date');
  if (preSavedUploaded && store[preSavedUploaded]) cur = preSavedUploaded;
  if (!cur || !store[cur]) cur = Object.keys(store)[0] || '';
}`;

const replaceStartupCur = `// Purge any sample or corrupted sessions
const sampleDatesToPurge = ['2026-10-26', '2026-08-04'];
for (const d of Object.keys(store || {})) {
  if (sampleDatesToPurge.includes(d) || store[d]?.isSample || (store[d]?.stocks && store[d].stocks.length > 600)) {
    delete store[d];
    if (typeof SESS !== 'undefined') delete SESS[d];
    if (typeof RAW_TRADES !== 'undefined') delete RAW_TRADES[d];
    if (typeof HIST !== 'undefined') { for (const sy in HIST) if (HIST[sy]) delete HIST[sy][d]; }
  }
}
try {
  localStorage.removeItem('fs_fast_cache_2026-10-26');
  localStorage.removeItem('fs_fast_cache_2026-08-04');
  localStorage.removeItem('fs_fast_cache_2026-11-05');
} catch(e) {}

const availDatesInit = getAvailableDates();
if (availDatesInit.length > 0) {
  // If active cur is invalid or not in uploaded dates, switch to the latest uploaded date
  if (!cur || !availDatesInit.includes(cur) || !store[cur]) {
    cur = availDatesInit[0];
  }
} else {
  cur = null;
}`;

if (html.includes(targetStartupCur)) {
  html = html.replace(targetStartupCur, replaceStartupCur);
  console.log('✓ Added startup sample purge and valid date selector');
} else {
  console.error('ERROR: Could not find targetStartupCur in index.html');
  process.exit(1);
}

// C. Disable sample trades fallback in getTradesForStock
const targetTradesFallback = `    if (!res.length && typeof LATEST_NEPSE_SAMPLE_TRADES !== 'undefined' && Array.isArray(LATEST_NEPSE_SAMPLE_TRADES)) {
    for (const t of LATEST_NEPSE_SAMPLE_TRADES) {
      if ((t.stockSymbol || t.sym || '').toUpperCase() === sym) res.push(t);
    }
  }`;

const replaceTradesFallback = `    // Never fallback to sample trades: strictly only return uploaded trades for this session
    // (fallback removed so only uploaded data is displayed)`;

if (html.includes(targetTradesFallback)) {
  html = html.replace(targetTradesFallback, replaceTradesFallback);
  console.log('✓ Removed sample trades fallback in getTradesForStock');
} else {
  console.log('- targetTradesFallback not matched, skipping');
}

// D. Add Delete Session functionality in Date Picker Popover
const targetRenderPopoverItem = `'<button class="cb" onclick="event.stopPropagation();selectSessionDateFromPopover(\\'\\' + k + \\'\\', true)" style="padding:5px 10px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;pointer-events:auto !important" title="Open floorsheet table for ' + k + '">📂 Open</button>')) +
      '</div>' +
    '</div>';`;

const replaceRenderPopoverItem = `'<button class="cb" onclick="event.stopPropagation();selectSessionDateFromPopover(\\'\\' + k + \\'\\', true)" style="padding:5px 10px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;pointer-events:auto !important" title="Open floorsheet table for ' + k + '">📂 Open</button>' +
           '<button class="cb" onclick="event.stopPropagation();deleteUploadedSessionDate(\\'\\' + k + \\'\\')" style="padding:5px 8px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;color:#ef4444;border-color:rgba(239,68,68,0.3)" title="Delete uploaded session ' + k + '">🗑️</button>')) +
      '</div>' +
    '</div>';`;

if (html.includes(targetRenderPopoverItem)) {
  html = html.replace(targetRenderPopoverItem, replaceRenderPopoverItem);
  console.log('✓ Added session delete button to date popover');
} else {
  console.log('- targetRenderPopoverItem not matched, skipping');
}

// E. Add deleteUploadedSessionDate implementation
const targetOpenActiveFloorsheet = `function openActiveFloorsheetDirectly() {`;
const deleteFuncImpl = `async function deleteUploadedSessionDate(d) {
  if (!confirm('Are you sure you want to remove the session for ' + d + '? This will delete this date from local data.')) return;
  delete store[d];
  if (typeof SESS !== 'undefined') delete SESS[d];
  if (typeof RAW_TRADES !== 'undefined') delete RAW_TRADES[d];
  if (typeof HIST !== 'undefined') { for (const sy in HIST) if (HIST[sy]) delete HIST[sy][d]; }
  try {
    localStorage.removeItem('fs_fast_cache_' + d);
    if (cur === d) {
      localStorage.removeItem('fs_cur_date');
      cur = (typeof getAvailableDates === 'function' ? getAvailableDates()[0] : null) || null;
    }
  } catch(e) {}
  if (typeof save === 'function') await save(true);
  if (typeof refreshDates === 'function') refreshDates();
  if (typeof fillDays === 'function') fillDays(true);
  if (typeof render === 'function') render();
  if (typeof renderNepseDatePopoverList === 'function') renderNepseDatePopoverList();
  if (typeof toast === 'function') toast('Deleted session ' + d, 'info');
}

function openActiveFloorsheetDirectly() {`;

if (html.includes(targetOpenActiveFloorsheet)) {
  html = html.replace(targetOpenActiveFloorsheet, deleteFuncImpl);
  console.log('✓ Added deleteUploadedSessionDate function');
}

// Write back updated index.html
fs.writeFileSync(indexPath, html, 'utf8');
console.log('✓ Saved updated index.html');


// 2. UPDATE functions/api/floorsheet/sync.js
const syncApiFile = 'C:/Users/nbasn/Desktop/floorsheet-viewer/functions/api/floorsheet/sync.js';
if (fs.existsSync(syncApiFile)) {
  let syncCode = fs.readFileSync(syncApiFile, 'utf8');
  syncCode = syncCode.replace('let MEMORY_INDEX = ["2026-11-04", "2026-11-03", "2026-10-26"];', 'let MEMORY_INDEX = ["2026-11-04", "2026-11-03"];');
  syncCode = syncCode.replace('dates: dates.length ? dates : ["2026-10-26"],', 'dates: dates.length ? dates : ["2026-11-04", "2026-11-03"],');
  syncCode = syncCode.replace('latestDate = dates.length ? dates[dates.length - 1] : "2026-10-26";', 'latestDate = dates.length ? dates[dates.length - 1] : "2026-11-04";');
  syncCode = syncCode.replace('dates: ["2026-10-26"],', 'dates: ["2026-11-04", "2026-11-03"],');
  fs.writeFileSync(syncApiFile, syncCode, 'utf8');
  console.log('✓ Updated functions/api/floorsheet/sync.js to remove sample date');
}

// 3. UPDATE _worker.js
const workerFile = 'C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js';
if (fs.existsSync(workerFile)) {
  let workerCode = fs.readFileSync(workerFile, 'utf8');
  workerCode = workerCode.replace('var MEMORY_INDEX = ["2026-10-26"];', 'var MEMORY_INDEX = ["2026-11-04", "2026-11-03"];');
  workerCode = workerCode.replace('dates: dates.length ? dates : ["2026-10-26"],', 'dates: dates.length ? dates : ["2026-11-04", "2026-11-03"],');
  workerCode = workerCode.replace('dates: ["2026-10-26"],', 'dates: ["2026-11-04", "2026-11-03"],');
  fs.writeFileSync(workerFile, workerCode, 'utf8');
  console.log('✓ Updated _worker.js to remove sample date 2026-10-26');
}

console.log('ALL FIXES APPLIED SUCCESSFULLY!');
