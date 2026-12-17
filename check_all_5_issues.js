const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

console.log('=== ITEM 1: TABLE OVERLAP (TURNOVER & VWAP) ===');
// Search for th or td related to turnover and vwap in table
const thMatches = [...html.matchAll(/<th[^>]*>(?:(?!<\/th>).)*(?:turnover|vwap)(?:(?!<\/th>).)*<\/th>/gi)];
thMatches.forEach(m => console.log('TH:', m[0]));

console.log('\n=== ITEM 2: CALENDAR ICON (DOUBLE CALENDAR) ===');
// Search for remixActiveDateBadge or where date selector button is rendered
const dateBtnMatches = [...html.matchAll(/id=["']remixDatePickerBtn["'][^>]*>([\s\S]*?)<\/button>/gi)];
dateBtnMatches.forEach(m => console.log('DATE BTN HTML:', m[0]));

const badgeMatches = [...html.matchAll(/remixActiveDateBadge/g)];
console.log('remixActiveDateBadge count:', badgeMatches.length);

console.log('\n=== ITEM 3: POPOVER ORDER & DATES ===');
const getAvailIdx = html.indexOf('function getAvailableDates(');
if (getAvailIdx !== -1) {
  console.log(html.substring(getAvailIdx, getAvailIdx + 500));
}

console.log('\n=== ITEM 4: 2026-11-05 DATA ===');
const n05 = html.indexOf('2026-11-05');
console.log('2026-11-05 in index.html:', n05 !== -1 ? 'Found at ' + n05 : 'Not found');
if (n05 !== -1) {
  console.log(html.substring(Math.max(0, n05 - 100), Math.min(html.length, n05 + 200)));
}

console.log('\n=== ITEM 5: WYCKOFF SCANNER CSS / DISPLAY ===');
const cscanIdx = html.indexOf('id="cscan"');
console.log(html.substring(cscanIdx - 50, cscanIdx + 250));
