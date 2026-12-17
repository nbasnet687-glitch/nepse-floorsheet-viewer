const fs = require('fs');
const crypto = require('crypto');

console.log('Restoring previous chart view format matching Image 1...');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

// ============================================================
// 1. RESTORE #cm MODAL CONTAINER TO THE PREVIOUS CLASSIC .cbox
// ============================================================
const tvTerminalRegex = /<div id="cm" onclick="if\(event\.target===this\)closeChart\(\)"><div class="cbox tv-terminal-mode">[\s\S]*?<div id="chartBottomBar" style="display:none">/;

const previousCm = `<div id="cm" onclick="if(event.target===this)closeChart()"><div class="cbox">
<div class="ch"><button onclick="stepSym(-1)" title="Previous stock">◀</button><input id="csym" list="symlist" autocomplete="off" placeholder="Symbol…" onchange="setSym(this.value)"><button onclick="stepSym(1)" title="Next stock">▶</button><b id="cs" style="font-size:14px;font-weight:600"></b><span id="lg"></span><button class="cb" id="btnToggleBt" onclick="toggleChartBacktest()" style="font-size:11px;font-weight:700" title="Toggle Strategy Backtest Bar at bottom">⚙️ Backtest</button><button class="cb" onclick="openCouncilForStock(CH.sym)" style="font-size:11px;font-weight:700;color:#a78bfa" title="Convene Autonomous Multi-Agent Syndicate for this stock">🏛️ Council</button><button onclick="closeChart()">✕ Close</button></div>
<div id="sbar"></div><div class="tools" id="tools"></div>
<div id="sigPopover" class="tv-popover" style="display:none"></div>
<div id="drawPopover" class="tv-popover" style="display:none"></div>
<div id="scanPopover" class="tv-popover" style="display:none"></div>
<div id="displayPopover" class="tv-popover" style="display:none"></div>
<div id="chartThemePopover" class="tv-popover" style="display:none"></div>
<div id="chips"></div><div id="cscan" class="ipn" style="display:none;max-height:480px;margin:12px 0"></div><div id="ip" class="ipn" style="display:none"></div><div id="mc"></div><div id="panes"></div><div id="sg"></div><div id="pat"></div>
<div id="chartBottomBar" style="display:none">`;

if (tvTerminalRegex.test(html)) {
  html = html.replace(tvTerminalRegex, previousCm);
  console.log('✔ Restored #cm modal markup to previous format');
} else {
  console.log('tvTerminalRegex did not match, checking if already previous format');
}

// ============================================================
// 2. RESTORE EXACT ui() TOOLBAR FUNCTION FROM IMAGE 1
// ============================================================
const previousUiFunction = `function ui(){
  const tf=[['1','1m'],['3','3m'],['5','5m'],['10','10m'],['15','15m'],['30','30m'],['60','1H'],['120','2H'],['240','4H'],['D','1D'],['W','1W'],['M','1M']].map(([k,l])=>\`<button class="\${CH.tf===k?'on':''}" onclick="setTf('\${k}')">\${l}</button>\`).join('');
  const ds=Object.keys(SESS).filter(d=>SESS[d]&&SESS[d][CH.sym]).sort().reverse();
  const dsel=CH.tf==='D'||CH.tf==='W'||CH.tf==='M'||!ds.length||CH.rng!=='ALL'?'':\`<select onchange="CH.date=this.value;draw()"><option value="ALL" \${CH.date==='ALL'?'selected':''}>All saved days</option>\${ds.map(d=>\`<option \${d===CH.date?'selected':''}>\${d}</option>\`).join('')}</select>\`;
  const ty=\`<select onchange="CH.type=this.value;draw()"><option value="candle" \${CH.type==='candle'?'selected':''}>Candles</option><option value="ha" \${CH.type==='ha'?'selected':''}>Heikin Ashi</option><option value="hollow" \${CH.type==='hollow'?'selected':''}>Hollow Candles</option><option value="bar" \${CH.type==='bar'?'selected':''}>OHLC Bars</option><option value="hlc" \${CH.type==='hlc'?'selected':''}>HLC Bars</option><option value="line" \${CH.type==='line'?'selected':''}>Line</option><option value="step" \${CH.type==='step'?'selected':''}>Stepline</option><option value="area" \${CH.type==='area'?'selected':''}>Area</option><option value="baseline" \${CH.type==='baseline'?'selected':''}>Baseline</option></select>\`;

  const activeSigCount = Object.keys(CH.sig || {}).filter(k => CH.sig[k]).length;
  const fxFormulaBtn = \`<button class="tv-btn on" onclick="openTradingViewFormulaSection()" style="background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;font-weight:900;border-radius:8px;padding:5px 12px;display:inline-flex;align-items:center;gap:6px;box-shadow:0 0 12px rgba(37,99,235,0.4)" title="TradingView Functions & Formulas Studio (Pine Script & Math Engine)"><span>fx</span> <span>Functions &amp; Formulas</span></button>\`;
  const sigBtn = \`<button id="btnSigMenu" class="tv-btn \${activeSigCount>0?'on':''}" onclick="toggleSigMenu(event)" title="Open Signals & Overlays Menu" style="font-weight:800;border-radius:8px;\${activeSigCount>0?'background:linear-gradient(135deg,#3b82f6,#8b5cf6);color:#fff':''}">⚡ Overlays (\${activeSigCount}) ▾</button>\`;

  const sg1 = [
    ['cndl','🕯️ Candlestick'],
    ['pa','⚡ Price Action'],
    ['orderflow','🌊 Order Flow'],
    ['mktprof','🏛️ Market Profile'],
    ['dow','📈 Dow Theory'],
    ['vsa','📊 VSA'],
    ['elliott','🌊 Elliott Wave']
  ].map(([k,l])=>\`<label class="chk" style="cursor:pointer;padding:2px 6px;border-radius:6px;\${CH.sig && CH.sig[k]?'background:rgba(59,130,246,0.18);font-weight:800;color:var(--tx)':''}"><input type="checkbox" \${CH.sig && CH.sig[k]?'checked':''} onchange="toggleChartSignal('\${k}')">\${l}</label>\`).join('');

  const sg2 = [
    ['snd','🎯 Supply/Demand'],
    ['inst','🏛️ Inst Flow'],
    ['buysell','📊 Buy/Sell Delta'],
    ['quad','🏛️ Quad'],
    ['wy','🧭 Wyckoff'],
    ['ict','⚡ ICT'],
    ['smc','🏛 SMC'],
    ['ctr','📊 CTR'],
    ['sr','🧱 S/R Levels']
  ].map(([k,l])=>\`<label class="chk" style="cursor:pointer;padding:2px 6px;border-radius:6px;\${CH.sig && CH.sig[k]?'background:rgba(59,130,246,0.18);font-weight:800;color:var(--tx)':''};\${k==='inst'&&CH.sig&&CH.sig[k]?'color:#10b981':''};\${k==='buysell'&&CH.sig&&CH.sig[k]?'color:#38bdf8':''}"><input type="checkbox" \${CH.sig && CH.sig[k]?'checked':''} onchange="toggleChartSignal('\${k}')">\${l}</label>\`).join('');

  const rg=[['W','1 Week'],['M','1 Month'],['Q','3 Months'],['H','6 Months'],['Y','1 Year'],['ALL','All'],['C','Custom']].map(([k,l])=>\`<button class="\${CH.rng===k?'on':''}" onclick="CH.rng='\${k}';draw()">\${l}</button>\`).join('');
  const cu=CH.rng==='C'?\`<input type="date" value="\${CH.from}" onchange="CH.from=this.value;draw()"> → <input type="date" value="\${CH.to}" onchange="CH.to=this.value;draw()">\`:'';

  // Complete Suite of TradingView Drawing Tools
  const tl=[
    ['h','— H-Line'],
    ['hr','→ Ray'],
    ['vl','| V-Line'],
    ['t','╱ Trend'],
    ['ch','⫽ Channel'],
    ['ext','↔ Extended'],
    ['f','% Fib'],
    ['fibext','⥹ Fib Ext'],
    ['pitch','⋔ Pitchfork'],
    ['box','▭ Zone/Box'],
    ['circle','◯ Circle'],
    ['meas','📐 Measure'],
    ['long','▲ Long Pos'],
    ['short','▼ Short Pos'],
    ['arr','➔ Arrow'],
    ['txt','✎ Note']
  ].map(([k,l])=>\`<button class="\${CH.tool===k?'on':''}" onclick="setTool('\${k}')">\${l}</button>\`).join('');

  const br='<div style="flex-basis:100%"></div>';
  const replayBar = CH.replayIdx != null ? \`<div style="display:flex;align-items:center;gap:6px;background:color-mix(in srgb,var(--card) 90%,var(--ac));border:1px solid var(--ac);padding:4px 10px;border-radius:8px;margin-right:6px">
    <b style="font-size:12px;color:var(--ac)">⏪ Replay Bar \${CH.replayIdx}/\${CC?CC.length:0}:</b>
    <button class="tv-btn" onclick="stepReplay(-1)" title="Step 1 bar backward">◀</button>
    <button class="tv-btn" onclick="stepReplay(1)" title="Step 1 bar forward">▶</button>
    <button class="tv-btn" id="btnPlayReplay" onclick="togglePlayReplay()">Play</button>
    <button class="tv-btn" onclick="exitReplay()" style="color:#ef4444">✕ Exit</button>
  </div>\` : '';

  $('tools').innerHTML = replayBar + tf + dsel + ty +
    \`<label class="chk"><input type="checkbox" \${CH.log?'checked':''} onchange="CH.log=this.checked;draw()">Log</label>\` +
    \`<button class="tv-btn \${CH.scaleMode==='percent'?'on':''}" onclick="CH.scaleMode=(CH.scaleMode==='percent'?'normal':'percent');draw()" title="Percentage Scale Mode (% change from visible start)">% Scale</button>\` +
    \`<button class="tv-btn \${CH.invertScale?'on':''}" onclick="CH.invertScale=!CH.invertScale;draw()" title="Invert Price Scale (Alt+I)">🔄 Invert</button>\` +
    \`<button class="tv-btn \${CH.watermark!==false?'on':''}" onclick="CH.watermark=!(CH.watermark!==false);draw()" title="Toggle Background Watermark">💧 Watermark</button>\` +
    \`<button class="tv-btn \${CH.showGrid!==false?'on':''}" onclick="CH.showGrid=!(CH.showGrid!==false);draw()" title="Toggle Grid Lines">▦ Grid</button>\` +
    \`<label class="chk" title="Snap drawings to high/low of nearest candle"><input type="checkbox" \${CH.magnet?'checked':''} onchange="CH.magnet=this.checked;ui()">Magnet</label>\` +
    br +
    fxFormulaBtn + sigBtn + sg1 +
    \`<button class="p" onclick="toggleScan('quad')" title="Unified Quad Confluence (Wyckoff + SMC + ICT + CTR)">🏛️ Quad scan</button>\` +
    \`<button class="p" onclick="toggleScan('W')" title="Wyckoff Accumulation/Distribution Scanner">🧭 Wyckoff scan</button>\` +
    br +
    sg2 +
    \`<button class="p" onclick="toggleScan('I')" title="ICT Liquidity & MSS Scanner">⚡ ICT scan</button>\` +
    \`<button class="tv-btn" onclick="setSigTab('WS');const sgEl=$('sg');if(sgEl)sgEl.scrollIntoView({behavior:'smooth',block:'start'});" title="Jump to When to Buy & When to Sell Directives" style="font-weight:800;color:#10b981;border-color:rgba(16,185,129,0.4)">🎯 Buy/Sell Directives ↓</button>\` +
    \`<select class="tv-hud-select" onchange="applyIndicatorPreset(this.value);this.value='';" title="TradingView Indicator Templates"><option value="">⚡ TV Templates ▾</option><option value="classic">Classic Swing (EMA + RSI)</option><option value="momentum">Momentum Breakout (Supertrend + MACD)</option><option value="reversion">Mean Reversion (BB + Stoch)</option><option value="smc">Smart Money Core (Whale + FVGs)</option><option value="clear">Clear Indicators</option></select>\` +
    \`<button class="tv-btn" onclick="openPriceAlertModal()" title="Set Price Alert">🔔 Alert</button>\` +
    \`<button class="tv-btn \${CH.replayIdx!=null?'on':''}" onclick="toggleBarReplay()" title="TradingView Bar Replay Simulator">⏪ Replay</button>\` +
    \`<button onclick="compareStock()" title="Compare with another stock">⚖ Compare</button>\` +
    \`<button onclick="shot()" title="Save picture as PNG">📷</button>\` +
    \`<button onclick="exportCandleCsv()" title="Export OHLCV data as CSV">📊 CSV</button>\` +
    br +
    \`<span class="small" style="margin:0">Range:</span>\` + rg + cu +
    br +
    \`<button class="\${CH.ipo?'on':''}" onclick="CH.ipo=!CH.ipo;ui()">fx Indicators</button>\` +
    \`<button class="p" onclick="openStudioModal()" title="Pine / Custom Indicator Studio">✨ Studio</button>\` +
    \`<span class="small" style="margin:0">Draw:</span>\` + tl +
    \`<button class="tv-btn \${CH.compactMarkers!==false?'on':''}" onclick="CH.compactMarkers=!(CH.compactMarkers!==false);draw()" title="Toggle Compact (TradingView) vs Expanded text markers" style="\${CH.compactMarkers!==false?'background:var(--ac);color:var(--onac);font-weight:800;border-radius:8px':''}"><span class="btn-lbl">\${CH.compactMarkers!==false?'🎯 TV Compact (Clean)':'🏷️ Full Labels'}</span></button>\` +
    \`<button class="tv-btn" onclick="toggleChartFullscreen()" title="Toggle Fullscreen Canvas">⛶ Fullscreen</button>\` +
    \`<button onclick="undoShape()" title="Undo last drawing (Ctrl+Z)">↩ Undo</button>\` +
    \`<button onclick="CH.hideShapes=!CH.hideShapes;draw()" title="Toggle hide drawings">\${CH.hideShapes?'Show Drawings':'👁🗨 Hide'}</button>\` +
    \`<button onclick="clearShapes()">🗑 Clear</button>\` +
    (CH.tool?\`<span class="small" style="margin:0;color:var(--ac);font-weight:700">\${CH.pend?'Click second point…':'Click chart to start drawing…'}</span>\`:'');

  $('ip').style.display=CH.ipo?'block':'none';
  $('chips').innerHTML=[...Object.entries(CH.ov),...Object.entries(CH.pn)].map(([k,p])=>\`<span class="chip" onclick="editInd('\${k}')" title="Click to edit parameters">\${IND[k]?IND[k].n:k}\${p&&p.length?' ('+p.join(', ')+')':''} <b onclick="event.stopPropagation();addInd('\${k}')">✕</b></span>\`).join('');
}`;

// Replace current ui() definition with previousUiFunction
const currentUiStartRegex = /function ui\(\)\s*\{/;
const uiStartMatch = html.match(currentUiStartRegex);
if (uiStartMatch) {
  const uiStartIdx = uiStartMatch.index;
  const ipDisplayIdx = html.indexOf("$('ip').style.display", uiStartIdx);
  const uiEndIdx = html.indexOf("join('');\n}", ipDisplayIdx);
  if (uiStartIdx !== -1 && uiEndIdx !== -1) {
    const fullEndIdx = uiEndIdx + "join('');\n}".length;
    html = html.substring(0, uiStartIdx) + previousUiFunction + html.substring(fullEndIdx);
    console.log('✔ Replaced ui() with exact previous format toolbar implementation');
  } else {
    console.warn('Could not find ui() boundaries');
  }
}

// ============================================================
// 3. ENSURE SAFE toggleTvFunctionFromStudio AND IND SAFEGUARDS ARE PRESERVED
// ============================================================
// We keep the fixed toggleTvFunctionFromStudio so that when the user clicks "+ Add to Chart"
// in Functions & Formulas, it properly plots on the chart canvas without any crashes!
console.log('toggleTvFunctionFromStudio present?', html.includes('toggleTvFunctionFromStudio'));

// Save updated index.html
fs.writeFileSync(indexPath, html, 'utf8');
console.log('✔ Saved updated index.html, total size:', html.length);

// ============================================================
// 4. TRIPLE-SYNC ACROSS ALL TARGETS
// ============================================================
const target1 = 'C:/Users/nbasn/Desktop/floorsheet-viewer/floorsheet_viewer.html';
const target2 = 'C:/Users/nbasn/Desktop/floorsheet_viewer.html';
fs.writeFileSync(target1, html, 'utf8');
fs.writeFileSync(target2, html, 'utf8');

const hash1 = crypto.createHash('sha256').update(html).digest('hex');
const hash2 = crypto.createHash('sha256').update(fs.readFileSync(target1)).digest('hex');
const hash3 = crypto.createHash('sha256').update(fs.readFileSync(target2)).digest('hex');

console.log('Triple-sync hashes:');
console.log('index.html:            ', hash1);
console.log('floorsheet_viewer.html:', hash2);
console.log('Desktop/...html:       ', hash3);
if (hash1 === hash2 && hash2 === hash3) {
  console.log('✔ TRIPLE-SYNC VERIFIED: ALL THREE TARGETS ARE BYTE-FOR-BYTE IDENTICAL!');
} else {
  throw new Error('Hash mismatch across targets!');
}
