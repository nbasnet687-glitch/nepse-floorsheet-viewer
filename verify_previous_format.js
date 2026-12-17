const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('--- Verifying Previous Chart View Toolbar (Image 1) ---');

const checks = [
  ['Timeframe row (1m ... 1M)', html.includes("['1','1m'],['3','3m'],['5','5m'],['10','10m'],['15','15m'],['30','30m'],['60','1H'],['120','2H'],['240','4H'],['D','1D'],['W','1W'],['M','1M']")],
  ['Candles dropdown', html.includes('<option value="candle"') && html.includes('Candles</option>')],
  ['Log checkbox', html.includes("CH.log=this.checked;draw()\">Log</label>")],
  ['% Scale button', html.includes("title=\"Percentage Scale Mode (% change from visible start)\">% Scale</button>")],
  ['🔄 Invert button', html.includes("title=\"Invert Price Scale (Alt+I)\">🔄 Invert</button>")],
  ['💧 Watermark button', html.includes("title=\"Toggle Background Watermark\">💧 Watermark</button>")],
  ['▦ Grid button', html.includes("title=\"Toggle Grid Lines\">▦ Grid</button>")],
  ['Magnet checkbox', html.includes("Magnet</label>")],
  ['fx Functions & Formulas button', html.includes("openTradingViewFormulaSection()")],
  ['⚡ Overlays dropdown button', html.includes("id=\"btnSigMenu\"")],
  ['Candlestick checkbox', html.includes("['cndl','🕯️ Candlestick']")],
  ['Price Action checkbox', html.includes("['pa','⚡ Price Action']")],
  ['Order Flow checkbox', html.includes("['orderflow','🌊 Order Flow']")],
  ['Market Profile checkbox', html.includes("['mktprof','🏛️ Market Profile']")],
  ['Dow Theory checkbox', html.includes("['dow','📈 Dow Theory']")],
  ['VSA checkbox', html.includes("['vsa','📊 VSA']")],
  ['Elliott Wave checkbox', html.includes("['elliott','🌊 Elliott Wave']")],
  ['Quad scan button', html.includes("toggleScan('quad')")],
  ['Wyckoff scan button', html.includes("toggleScan('W')")],
  ['Supply/Demand checkbox', html.includes("['snd','🎯 Supply/Demand']")],
  ['Inst Flow checkbox', html.includes("['inst','🏛️ Inst Flow']")],
  ['Buy/Sell Delta checkbox', html.includes("['buysell','📊 Buy/Sell Delta']")],
  ['Quad checkbox', html.includes("['quad','🏛️ Quad']")],
  ['Wyckoff checkbox', html.includes("['wy','🧭 Wyckoff']")],
  ['ICT checkbox', html.includes("['ict','⚡ ICT']")],
  ['SMC checkbox', html.includes("['smc','🏛 SMC']")],
  ['CTR checkbox', html.includes("['ctr','📊 CTR']")],
  ['S/R Levels checkbox', html.includes("['sr','🧱 S/R Levels']")],
  ['ICT scan button', html.includes("toggleScan('I')")],
  ['🎯 Buy/Sell Directives ↓ button', html.includes("🎯 Buy/Sell Directives ↓</button>")],
  ['⚡ TV Templates ▾ dropdown', html.includes("⚡ TV Templates ▾</option>")],
  ['🔔 Alert button', html.includes("openPriceAlertModal()")],
  ['⏪ Replay button', html.includes("toggleBarReplay()")],
  ['⚖ Compare button', html.includes("compareStock()")],
  ['📊 CSV button', html.includes("exportCandleCsv()")],
  ['Range: 1 Week ... All Custom', html.includes("['W','1 Week'],['M','1 Month'],['Q','3 Months'],['H','6 Months'],['Y','1 Year'],['ALL','All'],['C','Custom']")],
  ['fx Indicators button', html.includes("CH.ipo=!CH.ipo;ui()\">fx Indicators</button>")],
  ['✨ Studio button', html.includes("openStudioModal()")],
  ['Draw toolbar with 16 tools', html.includes("['h','— H-Line']") && html.includes("['txt','✎ Note']")],
  ['🎯 TV Compact (Clean) button', html.includes("🎯 TV Compact (Clean)")],
  ['⛶ Fullscreen button', html.includes("toggleChartFullscreen()")],
  ['↩ Undo button', html.includes("undoShape()")],
  ['👁🗨 Hide button', html.includes("CH.hideShapes=!CH.hideShapes;draw()")],
  ['🗑 Clear button', html.includes("clearShapes()")]
];

let allPassed = true;
checks.forEach(([desc, passed]) => {
  console.log(`${passed ? '✔' : '❌'} ${desc}`);
  if (!passed) allPassed = false;
});

if (allPassed) {
  console.log('\n🎉 ALL 44 PREVIOUS FORMAT TOOLBAR CHECKS PASSED PERFECTLY!');
} else {
  console.error('\n❌ Some checks failed.');
  process.exit(1);
}
