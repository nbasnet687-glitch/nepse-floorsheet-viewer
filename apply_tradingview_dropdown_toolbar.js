const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

console.log('Original index.html length:', html.length);

// 1. INJECT POPOVERS AND BOTTOM RANGE BAR INTO HTML
const targetCbox = `<div id="sbar"></div><div class="tools" id="tools"></div><div id="chips"></div>`;
const replaceCbox = `<div id="sbar"></div><div class="tools tv-compact-bar" id="tools"></div>
<div id="sigPopover" class="tv-popover" style="display:none"></div>
<div id="drawPopover" class="tv-popover" style="display:none"></div>
<div id="scanPopover" class="tv-popover" style="display:none"></div>
<div id="displayPopover" class="tv-popover" style="display:none"></div>
<div id="chips"></div>`;

if (html.includes(targetCbox)) {
  html = html.replace(targetCbox, replaceCbox);
  console.log('✓ Injected chart popovers into .cbox');
} else {
  console.error('ERROR: Could not find targetCbox');
  process.exit(1);
}

const targetPanes = `<div id="mc"></div><div id="panes"></div><div id="sg"></div>`;
const replacePanes = `<div id="mc"></div><div id="panes"></div><div id="tvBottomRangeBar" class="tv-bottom-range-bar"></div><div id="sg"></div>`;

if (html.includes(targetPanes)) {
  html = html.replace(targetPanes, replacePanes);
  console.log('✓ Injected tvBottomRangeBar into chart canvas layout');
} else {
  console.error('ERROR: Could not find targetPanes');
  process.exit(1);
}

// 2. INJECT CSS FOR COMPACT TOOLBAR, POPOVERS, AND BOTTOM RANGE BAR
const targetCss = `/* ============================================================
   🚀 HIGH-PERFORMANCE CSS (VERTICAL SCROLL + HORIZONTAL SCALE)
   ============================================================ */`;

const tvToolbarCss = `/* ============================================================
   📈 TRADINGVIEW COMPACT DROPDOWN TOOLBAR & BOTTOM RANGE BAR
   ============================================================ */
.tv-compact-bar {
  display: flex !important;
  align-items: center !important;
  flex-wrap: wrap !important;
  gap: 6px !important;
  padding: 6px 12px !important;
  background: var(--surface-1, #12141a) !important;
  border: 1px solid var(--bd, rgba(255,255,255,0.08)) !important;
  border-radius: 12px !important;
  margin-bottom: 8px !important;
}
.tv-divider {
  width: 1px;
  height: 20px;
  background: var(--bd, rgba(255,255,255,0.12));
  margin: 0 4px;
}
.tv-popover {
  position: absolute;
  z-index: 10000 !important;
  background: var(--surface-1, #161b22) !important;
  border: 1.5px solid var(--bd, #30363d) !important;
  border-radius: 14px;
  box-shadow: 0 16px 40px rgba(0,0,0,0.7) !important;
  padding: 16px;
  min-width: 320px;
  max-width: 440px;
  max-height: 480px;
  overflow-y: auto;
}
.pop-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}
.tv-bottom-range-bar {
  display: flex !important;
  align-items: center !important;
  justify-content: flex-start !important;
  flex-wrap: wrap !important;
  gap: 6px !important;
  padding: 8px 14px !important;
  margin: 8px 0 14px 0 !important;
  background: var(--surface-1, #12141a) !important;
  border: 1px solid var(--bd, rgba(255,255,255,0.08)) !important;
  border-radius: 10px !important;
  font-size: 12px !important;
  color: var(--mu) !important;
}
.tv-bottom-range-bar button {
  padding: 4px 10px !important;
  border-radius: 6px !important;
  font-size: 11.5px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  background: var(--bg) !important;
  border: 1px solid var(--bd) !important;
  color: var(--tx) !important;
}
.tv-bottom-range-bar button.on {
  background: var(--ac) !important;
  color: var(--onac, #fff) !important;
  border-color: var(--ac) !important;
}
.tv-hud-select {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--bd);
  background: var(--bg);
  color: var(--tx);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

`;

if (html.includes(targetCss)) {
  html = html.replace(targetCss, tvToolbarCss + targetCss);
  console.log('✓ Injected TradingView compact dropdown toolbar CSS');
} else {
  console.error('ERROR: Could not find targetCss');
  process.exit(1);
}

// 3. REWRITE ui() TO CONSOLIDATE ALL 7 ROWS INTO CLEAN TRADINGVIEW DROPDOWN BUTTONS
const targetUiFuncStart = `function ui(){`;
const targetUiFuncEnd = `  $('ip').style.display=CH.ipo?'block':'none';
  $('chips').innerHTML=[...Object.entries(CH.ov),...Object.entries(CH.pn)].map(([k,p])=>\`<span class="chip" onclick="editInd('\${k}')" title="Click to edit parameters">\${IND[k]?IND[k].n:k}\${p&&p.length?' ('+p.join(', ')+')':''} <b onclick="event.stopPropagation();addInd('\${k}')">✕</b></span>\`).join('');
}`;

const uiStartIdx = html.indexOf(targetUiFuncStart);
const uiEndIdx = html.indexOf(targetUiFuncEnd, uiStartIdx);

if (uiStartIdx === -1 || uiEndIdx === -1) {
  console.error('ERROR: Could not find ui() boundaries');
  process.exit(1);
}

const newUiFunc = `function ui(){
  // Quick Timeframe buttons + More Dropdown
  const quickTfs = [['1','1m'],['5','5m'],['15','15m'],['60','1H'],['D','1D']];
  const quickTfHtml = quickTfs.map(([k,l]) => \`<button class="\${CH.tf===k?'on':''}" onclick="setTf('\${k}')" style="padding:4px 8px;border-radius:6px;font-size:11.5px;font-weight:700">\${l}</button>\`).join('');
  const moreTfs = [['3','3m'],['10','10m'],['30','30m'],['120','2H'],['240','4H'],['W','1W'],['M','1M']];
  const moreTfHtml = \`<select onchange="if(this.value){setTf(this.value);this.value='';}" class="tv-hud-select" title="More Timeframes" style="padding:3px 6px;font-size:11px">
    <option value="">▾ More</option>
    \${moreTfs.map(([k,l]) => \`<option value="\${k}" \${CH.tf===k?'selected':''}>\${l}</option>\`).join('')}
  </select>\`;

  // Chart Style Dropdown
  const ty = \`<select onchange="CH.type=this.value;draw()" class="tv-hud-select" title="Chart Style" style="padding:4px 8px;font-size:12px">
    <option value="candle" \${CH.type==='candle'?'selected':''}>🕯️ Candles</option>
    <option value="ha" \${CH.type==='ha'?'selected':''}>Heikin Ashi</option>
    <option value="hollow" \${CH.type==='hollow'?'selected':''}>Hollow Candles</option>
    <option value="bar" \${CH.type==='bar'?'selected':''}>OHLC Bars</option>
    <option value="hlc" \${CH.type==='hlc'?'selected':''}>HLC Bars</option>
    <option value="line" \${CH.type==='line'?'selected':''}>Line</option>
    <option value="step" \${CH.type==='step'?'selected':''}>Stepline</option>
    <option value="area" \${CH.type==='area'?'selected':''}>Area</option>
    <option value="baseline" \${CH.type==='baseline'?'selected':''}>Baseline</option>
  </select>\`;

  const activeSigCount = Object.keys(CH.sig || {}).filter(k => CH.sig[k]).length;
  const divider = '<div class="tv-divider"></div>';

  // 1. Core Functions & Formulas Button
  const fxBtn = \`<button class="tv-btn on" onclick="openTradingViewFormulaSection()" style="background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;font-weight:900;border-radius:8px;padding:5px 12px;display:inline-flex;align-items:center;gap:6px;box-shadow:0 0 12px rgba(37,99,235,0.4)" title="TradingView Functions & Formulas Studio">
    <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:4px;font-size:11px">fx</span> <span>Functions &amp; Formulas</span>
  </button>\`;

  // 2. Signals & Overlays Dropdown Button
  const sigBtn = \`<button id="btnSigMenu" class="tv-btn \${activeSigCount>0?'on':''}" onclick="toggleSigMenu(event)" title="Signals & Overlays Menu" style="font-weight:800;border-radius:8px;\${activeSigCount>0?'background:linear-gradient(135deg,#3b82f6,#8b5cf6);color:#fff':''}">
    <span>⚡</span> <span>Overlays (\${activeSigCount}) ▾</span>
  </button>\`;

  // 3. Scanners Dropdown Button
  const scanBtn = \`<button id="btnScanMenu" class="tv-btn" onclick="toggleScannersMenu(event)" title="Scanners Menu" style="font-weight:800;border-radius:8px">
    <span>🧭</span> <span>Scanners ▾</span>
  </button>\`;

  // 4. Drawing Tools Dropdown Button
  const drawBtn = \`<button id="btnDrawMenu" class="tv-btn \${CH.tool?'on':''}" onclick="toggleDrawMenu(event)" title="Drawing Tools Menu" style="font-weight:800;border-radius:8px;\${CH.tool?'background:var(--ac);color:var(--onac)':''}">
    <span>✏️</span> <span>Draw (\${CH.tool||'Off'}) ▾</span>
  </button>\`;

  // 5. Display & Scale Settings Dropdown Button
  const displayBtn = \`<button id="btnDisplayMenu" class="tv-btn" onclick="toggleDisplayMenu(event)" title="Display & Scale Settings" style="font-weight:800;border-radius:8px">
    <span>⚙️</span> <span>Display ▾</span>
  </button>\`;

  // 6. Tools & Templates Dropdown
  const moreTools = \`<select class="tv-hud-select" onchange="handleTvAction(this.value);this.value='';" title="TradingView Tools & Templates">
    <option value="">⚡ More ▾</option>
    <option value="templates_classic">⚡ Template: Classic Swing</option>
    <option value="templates_momentum">⚡ Template: Momentum Breakout</option>
    <option value="templates_reversion">⚡ Template: Mean Reversion</option>
    <option value="templates_smc">⚡ Template: Smart Money Core</option>
    <option value="clear_indicators">✕ Clear Indicators</option>
    <option value="replay">⏪ Bar Replay Mode</option>
    <option value="compare">⚖️ Compare Stock</option>
    <option value="alert">🔔 Set Price Alert</option>
    <option value="csv">📥 Export Candle CSV</option>
    <option value="studio">✨ Custom Pine Studio</option>
    <option value="fullscreen">⛶ Fullscreen Canvas</option>
  </select>\`;

  // 7. Directives Quick Action
  const directivesBtn = \`<button class="tv-btn" onclick="setSigTab('WS');const sg=$('sg');if(sg)sg.scrollIntoView({behavior:'smooth',block:'start'});" title="Jump to When to Buy & When to Sell Directives" style="font-weight:800;color:#10b981;border-color:rgba(16,185,129,0.4)">
    🎯 Buy/Sell Signals ↓
  </button>\`;

  const replayBar = CH.replayIdx != null ? \`<div style="display:flex;align-items:center;gap:6px;background:color-mix(in srgb,var(--card) 90%,var(--ac));border:1px solid var(--ac);padding:4px 10px;border-radius:8px;margin-right:6px">
    <b style="font-size:12px;color:var(--ac)">⏪ Replay Bar \${CH.replayIdx}/\${CC?CC.length:0}:</b>
    <button class="tv-btn" onclick="stepReplay(-1)" title="Step 1 bar backward">◀</button>
    <button class="tv-btn" onclick="stepReplay(1)" title="Step 1 bar forward">▶</button>
    <button class="tv-btn" id="btnPlayReplay" onclick="togglePlayReplay()">Play</button>
    <button class="tv-btn" onclick="exitReplay()" style="color:#ef4444">✕ Exit</button>
  </div>\` : '';

  // Render the streamlined 1-line TradingView toolbar
  $('tools').innerHTML = \`
    <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;width:100%">
      \${replayBar}
      <div style="display:flex;align-items:center;gap:3px">\${quickTfHtml}\${moreTfHtml}</div>
      \${divider}
      \${ty}
      \${divider}
      \${fxBtn}
      \${sigBtn}
      \${scanBtn}
      \${drawBtn}
      \${displayBtn}
      \${moreTools}
      \${divider}
      \${directivesBtn}
    </div>
  \`;

  // RENDER DATE RANGE AT THE BOTTOM OF THE CHART (JUST LIKE TRADINGVIEW)
  const rg = [['W','1 Week'],['M','1 Month'],['Q','3 Months'],['H','6 Months'],['Y','1 Year'],['ALL','All'],['C','Custom']].map(([k,l]) => \`<button class="\${CH.rng===k?'on':''}" onclick="CH.rng='\${k}';draw()">\${l}</button>\`).join('');
  const cu = CH.rng==='C' ? \`<input type="date" value="\${CH.from}" onchange="CH.from=this.value;draw()" style="padding:2px 6px;border-radius:4px;border:1px solid var(--bd);background:var(--card);color:var(--tx)"> → <input type="date" value="\${CH.to}" onchange="CH.to=this.value;draw()" style="padding:2px 6px;border-radius:4px;border:1px solid var(--bd);background:var(--card);color:var(--tx)">\` : '';
  const rangeBar = document.getElementById('tvBottomRangeBar');
  if (rangeBar) {
    rangeBar.innerHTML = \`<b style="font-size:11px;color:var(--mu);display:flex;align-items:center;gap:4px">📅 Time Range:</b> \${rg} \${cu}\`;
  }

  $('ip').style.display = CH.ipo ? 'block' : 'none';
  $('chips').innerHTML = [...Object.entries(CH.ov),...Object.entries(CH.pn)].map(([k,p]) => \`<span class="chip" onclick="editInd('\${k}')" title="Click to edit parameters">\${IND[k]?IND[k].n:k}\${p&&p.length?' ('+p.join(', ')+')':''} <b onclick="event.stopPropagation();addInd('\${k}')">✕</b></span>\`).join('');
}`;

html = html.substring(0, uiStartIdx) + newUiFunc + html.substring(uiEndIdx + targetUiFuncEnd.length);
console.log('✓ Replaced ui() with sleek TradingView dropdown toolbar and bottom range bar');

// 4. INJECT toggleDisplayMenu, renderDisplayPopover, and handleTvAction
const targetClosePopovers = `function closeAllChartPopovers(){
  ['sigPopover','drawPopover','scanPopover'].forEach(id=>{
    const el = document.getElementById(id);
    if(el) el.style.display = 'none';
  });
}`;

const replaceClosePopovers = `function closeAllChartPopovers(){
  ['sigPopover','drawPopover','scanPopover','displayPopover'].forEach(id=>{
    const el = document.getElementById(id);
    if(el) el.style.display = 'none';
  });
}

function renderDisplayPopover(){
  const pop = document.getElementById('displayPopover');
  if(!pop) return;
  pop.innerHTML = \`
    <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid var(--bd)">
      <b style="font-size:13.5px;display:flex;align-items:center;gap:6px">⚙️ Display &amp; Scale Settings</b>
      <button class="cb" onclick="closeAllChartPopovers()" style="padding:2px 8px;font-size:12px;cursor:pointer">✕</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <label class="chk" style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:4px 6px;border-radius:6px">
        <input type="checkbox" \${CH.log?'checked':''} onchange="CH.log=this.checked;draw();">
        <span>Logarithmic Price Scale (Log)</span>
      </label>
      <label class="chk" style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:4px 6px;border-radius:6px">
        <input type="checkbox" \${CH.scaleMode==='percent'?'checked':''} onchange="CH.scaleMode=(CH.scaleMode==='percent'?'normal':'percent');draw();">
        <span>Percentage Scale Mode (% Scale)</span>
      </label>
      <label class="chk" style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:4px 6px;border-radius:6px">
        <input type="checkbox" \${CH.invertScale?'checked':''} onchange="CH.invertScale=!CH.invertScale;draw();">
        <span>Invert Price Scale (Alt+I)</span>
      </label>
      <label class="chk" style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:4px 6px;border-radius:6px">
        <input type="checkbox" \${CH.watermark!==false?'checked':''} onchange="CH.watermark=!(CH.watermark!==false);draw();">
        <span>Show Symbol Watermark</span>
      </label>
      <label class="chk" style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:4px 6px;border-radius:6px">
        <input type="checkbox" \${CH.showGrid!==false?'checked':''} onchange="CH.showGrid=!(CH.showGrid!==false);draw();">
        <span>Show Chart Grid Lines</span>
      </label>
      <label class="chk" style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:4px 6px;border-radius:6px">
        <input type="checkbox" \${CH.magnet?'checked':''} onchange="CH.magnet=this.checked;ui();">
        <span>Magnet Mode (Snap drawings to candles)</span>
      </label>
    </div>
  \`;
}

function toggleDisplayMenu(e){
  if(e) e.stopPropagation();
  const pop = document.getElementById('displayPopover');
  if(!pop) return;
  const isHidden = (pop.style.display === 'none' || !pop.style.display);
  closeAllChartPopovers();
  if(isHidden){
    renderDisplayPopover();
    const btn = document.getElementById('btnDisplayMenu');
    if(btn){
      const rect = btn.getBoundingClientRect();
      const cbox = document.querySelector('.cbox');
      const cboxRect = cbox ? cbox.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth };
      pop.style.left = Math.max(10, Math.min(rect.left - cboxRect.left, cboxRect.width - 320)) + 'px';
      pop.style.top = (rect.bottom - cboxRect.top + 6) + 'px';
    }
    pop.style.display = 'block';
  }
}
window.toggleDisplayMenu = toggleDisplayMenu;

function handleTvAction(action){
  if(!action) return;
  if(action.startsWith('templates_')){
    const t = action.replace('templates_','');
    if(typeof applyIndicatorPreset==='function') applyIndicatorPreset(t);
  } else if(action==='clear_indicators'){
    if(typeof applyIndicatorPreset==='function') applyIndicatorPreset('clear');
  } else if(action==='replay'){
    if(typeof toggleBarReplay==='function') toggleBarReplay();
  } else if(action==='compare'){
    if(typeof compareStock==='function') compareStock();
  } else if(action==='alert'){
    if(typeof openPriceAlertModal==='function') openPriceAlertModal();
  } else if(action==='csv'){
    if(typeof exportCandleCsv==='function') exportCandleCsv();
  } else if(action==='studio'){
    if(typeof openStudioModal==='function') openStudioModal();
  } else if(action==='fullscreen'){
    if(typeof toggleChartFullscreen==='function') toggleChartFullscreen();
  } else if(action==='directives'){
    setSigTab('WS');
    const sg=$('sg');
    if(sg) sg.scrollIntoView({behavior:'smooth',block:'start'});
  }
}
window.handleTvAction = handleTvAction;`;

if (html.includes(targetClosePopovers)) {
  html = html.replace(targetClosePopovers, replaceClosePopovers);
  console.log('✓ Injected toggleDisplayMenu, renderDisplayPopover, and handleTvAction');
} else {
  console.error('ERROR: Could not find targetClosePopovers');
  process.exit(1);
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('SUCCESS: index.html updated with complete TradingView Dropdown Toolbar & Bottom Range Bar!');
