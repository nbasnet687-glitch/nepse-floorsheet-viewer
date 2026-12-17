const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('--- VERIFICATION SCRIPT ---');
// 1. Check double calendar
const dateBtn = html.match(/<button[^>]*id=["']topbarDateDropdownBtn["'][^>]*>[\s\S]*?<\/button>/);
console.log('topbarDateDropdownBtn HTML:', dateBtn ? dateBtn[0] : 'NOT FOUND');

// 2. Check col-turnover and col-vwap in CSS
const turnoverCss = html.match(/\.col-turnover[\s\S]{0,200}/g);
console.log('Turnover CSS matches:', turnoverCss ? turnoverCss.length : 0);

// 3. Check Date popover sorting
const popoverSort = html.includes('ks = Array.from(new Set(ks)).filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort((a, b) => b.localeCompare(a));');
console.log('Date popover strict descending sort present?', popoverSort);

// 4. Check TV Dropdown Toolbar
console.log('TV Compact Bar present?', html.includes('tv-compact-bar'));
console.log('tvBottomRangeBar present?', html.includes('tvBottomRangeBar'));
console.log('Functions & Formulas button present?', html.includes('fx Functions & Formulas'));
