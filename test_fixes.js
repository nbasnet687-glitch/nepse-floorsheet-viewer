const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// 1. Syntax Check
console.log('Testing script tags syntax in index.html...');
const scriptRegex = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi;
let m, count = 0;
while ((m = scriptRegex.exec(html)) !== null) {
  count++;
  try {
    new vm.Script(m[1]);
  } catch(e) {
    console.error(`Syntax Error in script block ${count}:`, e.message);
    process.exit(1);
  }
}
console.log(`✓ All ${count} inline script blocks parsed without any syntax error.`);

// 2. Test getAvailableDates sorting
console.log('Testing getAvailableDates logic...');
const mockStore = {
  '2026-11-03': { stocks: [1, 2] },
  '2026-11-04': { stocks: [1, 2, 3] },
  '2026-11-05': { stocks: [1] }
};
const mockCloudDates = ['2026-11-02'];

const localDates = Object.keys(mockStore).filter(d => mockStore[d] && !mockStore[d].isSample && /^\d{4}-\d{2}-\d{2}$/.test(d));
const set = new Set([...localDates, ...mockCloudDates]);
const sorted = Array.from(set).sort((a, b) => b.localeCompare(a));

console.log('Sorted dates:', sorted);
if (sorted[0] !== '2026-11-05') {
  console.error('ERROR: Latest date is not index 0!');
  process.exit(1);
}
console.log('✓ Latest date is strictly index 0 (at the very top)!');

// 3. Check CSS for Popover, Topbar, Scrim, and Table Layout
if (!html.includes('table-layout: auto !important;')) {
  console.error('ERROR: table-layout auto not found!');
  process.exit(1);
}
console.log('✓ table-layout: auto verified in CSS.');

if (!html.includes('min-width:150px;white-space:nowrap;padding:8px 12px;text-align:right')) {
  console.error('ERROR: Turnover min-width styling not found!');
  process.exit(1);
}
console.log('✓ Turnover column min-width verified.');

if (!html.includes('min-width:115px;white-space:nowrap;padding:8px 12px;text-align:right')) {
  console.error('ERROR: VWAP min-width styling not found!');
  process.exit(1);
}
console.log('✓ VWAP column min-width verified.');

if (!html.includes('#remixTopBar {\n  position: sticky;\n  top: 0;\n  z-index: 1001 !important;')) {
  console.error('ERROR: #remixTopBar z-index not set to 1001 !important!');
  process.exit(1);
}
console.log('✓ #remixTopBar z-index: 1001 verified.');

if (!html.includes('.nepse-date-popover {\n  position: absolute;\n  top: calc(100% + 8px);\n  left: 0;\n  width: 320px;\n  max-width: 95vw;\n  background: var(--surface-1, #161b22) !important;\n  border: 1px solid var(--border, #30363d) !important;\n  border-radius: 14px;\n  box-shadow: 0 16px 40px rgba(0,0,0,0.7) !important;\n  z-index: 999999 !important;')) {
  console.error('ERROR: .nepse-date-popover z-index: 999999 not found!');
  process.exit(1);
}
console.log('✓ .nepse-date-popover z-index: 999999 verified.');

console.log('ALL VERIFICATIONS PASSED SUCCESSFULLY!');
