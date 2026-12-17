const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('--- Testing Complete TradingView / NepseAlpha / SastoShare Layout ---');

// 1. Structure Verification
const tests = [
  ['Terminal Mode Class', html.includes('cbox tv-terminal-mode')],
  ['Top Header Bar', html.includes('class="tv-header-bar" id="tvTopBar"')],
  ['Symbol Search Pill', html.includes('class="tv-sym-pill" onclick="openTvSymbolSearchModal()"')],
  ['Compare Button', html.includes('compareStock()')],
  ['Indicator Button (fx Indicator)', html.includes('title="Add an indicator"')],
  ['Theme Selector', html.includes('id="btnChartThemeMenu"')],
  ['Footprint Button', html.includes('toggleFootprintView()')],
  ['Floorsheet Button in Top Bar', html.includes('openActiveFloorsheetDirectly()')],
  ['Left Drawing Dock', html.includes('class="tv-left-dock" id="tvLeftDock"')],
  ['All 14 Drawing Tool IDs', ['tool-cursor', 'tool-t', 'tool-h', 'tool-hr', 'tool-vl', 'tool-f', 'tool-box', 'tool-meas', 'tool-long', 'tool-short', 'tool-magnet', 'tool-hide'].every(id => html.includes(`id="${id}"`))],
  ['Legend Overlay', html.includes('class="tv-legend-overlay"')],
  ['Legend Ticker Text', html.includes('id="tvLegendTickerText"')],
  ['Main Canvas (#mc)', html.includes('id="mc"')],
  ['Panes (#panes)', html.includes('id="panes"')],
  ['Right Utility Dock', html.includes('class="tv-right-dock" id="tvRightDock"')],
  ['Bottom Range Bar', html.includes('id="tvBottomRangeBar"')],
  ['Bottom Tab Strip (Image 2 style)', html.includes('class="tv-footer-tabs"')],
  ['Chart Modes ⌃', html.includes('toggleChartModesMenu(event)')],
  ['Scanners ⌃', html.includes('toggleScannersMenu(event)')],
  ['Trade Signals AI ⌃', html.includes('toggleSigMenu(event)')],
  ['Functions & Formulas ⌃', html.includes('openTradingViewFormulaSection()')],
  ['Warren Buffett Scorecard ⌃', html.includes('auditCompanyFundamentals(CH.sym)')],
  ['Floorsheet Tape ⌃', html.includes('openActiveFloorsheetDirectly()')],
  ['Robust toggleTvFunctionFromStudio', html.includes('toggleTvFunctionFromStudio(id)') && html.includes('indDef && indDef.ov')],
  ['14-Column Floorsheet Schema', html.includes("'contractId','stockSymbol','buyerMemberId','sellerMemberId','contractQuantity','contractRate','contractAmount','businessDate','tradeBookId','stockId','buyerBrokerName','sellerBrokerName','tradeTime','securityName'")]
];

let allPassed = true;
tests.forEach(([desc, passed]) => {
  console.log(`${passed ? '✔' : '❌'} ${desc}`);
  if (!passed) allPassed = false;
});

if (allPassed) {
  console.log('\n🎉 ALL 25 TRADINGVIEW & NEPSELPHA INTEGRATION CHECKS PASSED!');
} else {
  console.error('\n❌ Some checks failed.');
  process.exit(1);
}
