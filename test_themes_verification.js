const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('--- COMPREHENSIVE THEME VERIFICATION ---');

// 1. Check all themes in JS
const themesMatch = html.match(/THEMES\.([a-zA-Z0-9_-]+)\s*=/g);
console.log('THEMES properties assigned:', themesMatch ? themesMatch.map(s => s.replace(/THEMES\.|\s*=/g, '')) : []);

// 2. Check CSS data-theme selectors
const cssMatches = html.match(/:root\[data-theme=([a-zA-Z0-9_-]+)\]/g);
const uniqueCssThemes = Array.from(new Set(cssMatches ? cssMatches.map(s => s.replace(/:root\[data-theme=|\]/g, '')) : []));
console.log('Unique CSS themes:', uniqueCssThemes);
console.log('Total CSS themes count:', uniqueCssThemes.length);

// 3. Check Chart theme controllers
console.log('Has getActiveChartTheme?', html.includes('function getActiveChartTheme('));
console.log('Has setChartTheme?', html.includes('function setChartTheme('));
console.log('Has toggleChartThemeMenu?', html.includes('function toggleChartThemeMenu('));
console.log('Has chartThemePopover in DOM?', html.includes('id="chartThemePopover"'));
console.log('Has chartThemeBtn in ui()?', html.includes('toggleChartThemeMenu(event)'));

// 4. Check Topbar theme palette
console.log('Has themePickerPopover in DOM?', html.includes('id="themePickerPopover"'));
console.log('Has toggleThemePickerPopover?', html.includes('function toggleThemePickerPopover('));
console.log('Has renderTopbarThemePopover?', html.includes('function renderTopbarThemePopover('));

// 5. Floorsheet download schema verification
const floorsheetSchema = 'contractId\\tstockSymbol\\tbuyerMemberId\\tsellerMemberId\\tcontractQuantity\\tcontractRate\\tcontractAmount\\tbusinessDate\\ttradeBookId\\tstockId\\tbuyerBrokerName\\tsellerBrokerName\\ttradeTime\\tsecurityName';
const hasSchema = html.includes('contractId\\tstockSymbol\\tbuyerMemberId\\tsellerMemberId\\tcontractQuantity\\tcontractRate\\tcontractAmount\\tbusinessDate\\ttradeBookId\\tstockId\\tbuyerBrokerName\\tsellerBrokerName\\ttradeTime\\tsecurityName') || html.includes('contractId\tstockSymbol\tbuyerMemberId');
console.log('Floorsheet download schema intact?', hasSchema);
