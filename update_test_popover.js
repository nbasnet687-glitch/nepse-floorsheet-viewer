const fs = require('fs');
let testCode = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/test_popover_and_detective.js', 'utf8');

testCode = testCode.replace(
  'assert(indexHtml.includes("cleanDate = dBadge.textContent.replace(/^📅\\\\s*/, \'\').trim()"), "Should strip leading calendar emoji");',
  'assert(indexHtml.includes("m = (activeStr || badgeRaw).match(/\\\\d{4}-\\\\d{2}-\\\\d{2}/)"), "Should extract clean YYYY-MM-DD date without emojis");'
);

fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/test_popover_and_detective.js', testCode, 'utf8');
console.log('Updated test_popover_and_detective.js assertion');
