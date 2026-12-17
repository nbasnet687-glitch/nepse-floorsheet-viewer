const fs = require('fs');

let html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('Original size:', html.length);

// 1. Double calendar fix: Ensure remixActiveDateBadge HTML and JS never show double emojis
// Check HTML of topbarDateDropdownBtn
const oldBtnHtml = `<button class="topbar-date-btn" id="topbarDateDropdownBtn" onclick="toggleNepseDatePickerPopover(event)" title="Select Session Date (Holidays Disabled)">
      <span>📅</span>
      <span id="remixActiveDateBadge">Today</span>`;

const newBtnHtml = `<button class="topbar-date-btn" id="topbarDateDropdownBtn" onclick="toggleNepseDatePickerPopover(event)" title="Select Session Date (Holidays Disabled)">
      <span class="topbar-cal-icon">📅</span>
      <span id="remixActiveDateBadge">Today</span>`;

if (html.includes(oldBtnHtml)) {
  html = html.replace(oldBtnHtml, newBtnHtml);
  console.log('Updated topbarDateDropdownBtn HTML');
}

// Ensure JS never sets remixActiveDateBadge with emoji
html = html.replace(
  /const cleanCur = \(cur \|\| ''\)\.match\(\/\\d\{4\}-\\d\{2\}-\\d\{2\}\/\)\?\.\[0\] \|\| cur \|\| '';\s*if\(\$('remixActiveDateBadge')\)\s*\$('remixActiveDateBadge')\.textContent\s*=\s*cleanCur\s*\|\|\s*'Today';/,
  `const cleanCur = (cur || '').match(/\\d{4}-\\d{2}-\\d{2}/)?.[0] || (cur || '').replace(/[^0-9a-zA-Z\\s-]/g, '').trim() || 'Today';
  if ($('remixActiveDateBadge')) $('remixActiveDateBadge').textContent = cleanCur;`
);

// 2. Table Column Widths: Upgrade Turnover and VWAP in CSS and JS
// CSS update:
const oldTurnoverCss = `.enhanced-table th.col-turnover,
.enhanced-table td.col-turnover,
#t th.col-turnover,
#t td.col-turnover {
  min-width: 175px !important;
  white-space: nowrap !important;
  padding-left: 14px !important;
  padding-right: 14px !important;
  text-align: right !important;
}
.enhanced-table th.col-vwap,
.enhanced-table td.col-vwap,
#t th.col-vwap,
#t td.col-vwap {
  min-width: 125px !important;
  white-space: nowrap !important;
  padding-left: 12px !important;
  padding-right: 12px !important;
  text-align: right !important;
}`;

const newTurnoverCss = `.enhanced-table th.col-turnover,
.enhanced-table td.col-turnover,
#t th.col-turnover,
#t td.col-turnover {
  min-width: 195px !important;
  width: 195px !important;
  white-space: nowrap !important;
  padding-left: 16px !important;
  padding-right: 16px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
}
.enhanced-table th.col-vwap,
.enhanced-table td.col-vwap,
#t th.col-vwap,
#t td.col-vwap {
  min-width: 140px !important;
  width: 140px !important;
  white-space: nowrap !important;
  padding-left: 16px !important;
  padding-right: 16px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
}`;

if (html.includes(oldTurnoverCss)) {
  html = html.replace(oldTurnoverCss, newTurnoverCss);
  console.log('Updated Turnover & VWAP CSS to 195px / 140px');
}

// Also update JS inline styles in render()
html = html.replace(
  `thCols.push('<th class="col-turnover" style="min-width:175px;white-space:nowrap;padding:8px 14px;text-align:right"`,
  `thCols.push('<th class="col-turnover" style="min-width:195px;white-space:nowrap;padding:8px 16px;text-align:right"`
);

html = html.replace(
  `thCols.push('<th class="col-vwap" style="min-width:125px;white-space:nowrap;padding:8px 12px;text-align:right"`,
  `thCols.push('<th class="col-vwap" style="min-width:140px;white-space:nowrap;padding:8px 16px;text-align:right"`
);

html = html.replace(
  `cells.push('<td style="font-weight:600;min-width:175px;white-space:nowrap;padding:8px 14px;text-align:right" class="num-mono col-turnover">`,
  `cells.push('<td style="font-weight:600;min-width:195px;white-space:nowrap;padding:8px 16px;text-align:right" class="num-mono col-turnover">`
);

html = html.replace(
  `cells.push('<td class="num-mono col-vwap" style="min-width:125px;white-space:nowrap;padding:8px 12px;text-align:right">`,
  `cells.push('<td class="num-mono col-vwap" style="min-width:140px;white-space:nowrap;padding:8px 16px;text-align:right">`
);

// 3. Remove arbitrary stocks.length <= 600 restriction in getAvailableDates
const oldDatesFilter = `function getAvailableDates(){\n  const sampleDates = new Set(['2026-10-26', '2026-08-04']);\n  // STRICT: ONLY show dates that the user has actually uploaded with valid non-sample data\n  return Object.keys(store || {})\n    .filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d) && \n                 store[d] && \n                 !store[d].isSample && \n                 !sampleDates.has(d) && \n                 Array.isArray(store[d].stocks) && \n                 store[d].stocks.length > 0 && \n                 store[d].stocks.length <= 600)\n    .sort((a, b) => b.localeCompare(a));\n}`;

const newDatesFilter = `function getAvailableDates(){\n  const sampleDates = new Set(['2026-10-26', '2026-08-04']);\n  // STRICT: ONLY show dates that the user has actually uploaded with valid non-sample data\n  // Strictly sorted newest/latest date first (index 0 is at the top)\n  return Object.keys(store || {})\n    .filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d) && \n                 store[d] && \n                 !store[d].isSample && \n                 !sampleDates.has(d) && \n                 Array.isArray(store[d].stocks) && \n                 store[d].stocks.length > 0)\n    .sort((a, b) => b.localeCompare(a));\n}`;

if (html.includes(oldDatesFilter)) {
  html = html.replace(oldDatesFilter, newDatesFilter);
  console.log('Updated getAvailableDates() without <= 600 limitation');
} else {
  // Try regex replace
  html = html.replace(
    /Array\.isArray\(store\[d\]\.stocks\)\s*&&\s*store\[d\]\.stocks\.length\s*>\s*0\s*&&\s*store\[d\]\.stocks\.length\s*<=\s*600/,
    'Array.isArray(store[d].stocks) && store[d].stocks.length > 0'
  );
  console.log('Updated getAvailableDates() via regex');
}

fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', html, 'utf8');
console.log('Saved index.html, new size:', html.length);
