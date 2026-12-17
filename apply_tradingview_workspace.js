const fs = require('fs');

console.log('Reading base index.html...');
let html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// ============================================================
// 1. ADD TRADINGVIEW / NEPSELPHA / SASTO SHARE CSS
// ============================================================
const tvCss = `
/* ===== NEPSELPHA & SASTO SHARE TRADINGVIEW WORKSPACE STYLING ===== */
.tv-workspace {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 720px;
  background: var(--bg);
  color: var(--tx);
  font-family: -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif;
  overflow: hidden;
  position: relative;
  border-radius: 14px;
}
.cbox.tv-terminal-mode {
  width: min(1680px, 99vw) !important;
  height: 98vh !important;
  max-height: 98vh !important;
  padding: 0 !important;
  border-radius: 14px !important;
  overflow: hidden !important;
  display: flex !important;
  flex-direction: column !important;
  background: var(--bg) !important;
  box-shadow: 0 32px 80px rgba(0,0,0,0.65) !important;
}

/* TOP TOOLBAR (TradingView / NepseAlpha exact layout) */
.tv-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  min-height: 44px;
  padding: 0 10px;
  background: color-mix(in srgb, var(--card) 96%, var(--bg));
  border-bottom: 1px solid var(--bd);
  user-select: none;
  gap: 8px;
  overflow-x: auto;
  overflow-y: hidden;
}
.tv-header-left, .tv-header-right {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.tv-sym-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--ac) 14%, var(--card));
  border: 1px solid color-mix(in srgb, var(--ac) 35%, var(--bd));
  color: var(--tx);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.15s ease;
}
.tv-sym-pill:hover {
  background: color-mix(in srgb, var(--ac) 24%, var(--card));
  border-color: var(--ac);
}
.tv-sym-badge {
  background: var(--ac);
  color: var(--onac);
  font-size: 10px;
  font-weight: 900;
  padding: 1px 5px;
  border-radius: 4px;
}
.tv-top-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 8px;
  border-radius: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--tx);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}
.tv-top-btn:hover {
  background: color-mix(in srgb, var(--card) 90%, var(--ac));
  border-color: var(--bd);
}
.tv-top-btn.active, .tv-top-btn.on {
  background: color-mix(in srgb, var(--ac) 18%, var(--card));
  border-color: var(--ac);
  color: var(--ac);
}
.tv-top-btn.primary {
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
  color: #fff;
  border-color: #2563eb;
  box-shadow: 0 0 10px rgba(37,99,235,0.35);
}
.tv-top-btn.primary:hover {
  background: linear-gradient(135deg, #1d4ed8, #1e40af);
}
.tv-v-sep {
  width: 1px;
  height: 20px;
  background: var(--bd);
  margin: 0 2px;
  flex-shrink: 0;
}

/* MIDDLE ROW: Left Tools + Canvas + Right Tools */
.tv-main-stage {
  display: flex;
  flex: 1;
  position: relative;
  min-height: 480px;
  background: var(--bg);
  overflow: hidden;
}

/* LEFT DRAWING TOOLBAR (Docked) */
.tv-left-dock {
  width: 44px;
  min-width: 44px;
  background: color-mix(in srgb, var(--card) 98%, var(--bg));
  border-right: 1px solid var(--bd);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 0;
  gap: 4px;
  user-select: none;
  z-index: 10;
  overflow-y: auto;
}
.tv-tool-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--mu);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.12s ease;
  position: relative;
}
.tv-tool-btn:hover {
  background: color-mix(in srgb, var(--card) 85%, var(--ac));
  color: var(--tx);
  border-color: var(--bd);
}
.tv-tool-btn.active {
  background: var(--ac);
  color: var(--onac);
  border-color: var(--ac);
  box-shadow: 0 0 8px rgba(250,204,21,0.4);
}
.tv-tool-sep {
  width: 22px;
  height: 1px;
  background: var(--bd);
  margin: 3px 0;
}

/* CENTER CANVAS AREA */
.tv-canvas-center {
  flex: 1;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  background: var(--bg);
}
.tv-legend-overlay {
  position: absolute;
  top: 10px;
  left: 14px;
  z-index: 8;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.tv-legend-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 800;
  color: var(--tx);
  text-shadow: 0 1px 4px rgba(0,0,0,0.85);
}
.tv-legend-icon {
  width: 18px;
  height: 18px;
  background: #2563eb;
  color: #fff;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 900;
}
.tv-legend-ohlcv {
  font-size: 12px;
  color: var(--mu);
  font-family: 'Roboto Mono', 'SF Mono', monospace;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
  text-shadow: 0 1px 3px rgba(0,0,0,0.85);
  pointer-events: auto;
}

/* RIGHT UTILITY DOCK */
.tv-right-dock {
  width: 44px;
  min-width: 44px;
  background: color-mix(in srgb, var(--card) 98%, var(--bg));
  border-left: 1px solid var(--bd);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 0;
  gap: 4px;
  user-select: none;
  z-index: 10;
}

/* BOTTOM BAR & TABS */
.tv-footer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  min-height: 36px;
  padding: 0 12px;
  background: color-mix(in srgb, var(--card) 96%, var(--bg));
  border-top: 1px solid var(--bd);
  user-select: none;
  font-size: 11.5px;
  gap: 12px;
}
.tv-footer-range-group {
  display: flex;
  align-items: center;
  gap: 4px;
}
.tv-footer-range-group button {
  padding: 3px 8px;
  border-radius: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--mu);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.12s;
}
.tv-footer-range-group button:hover {
  background: var(--card);
  color: var(--tx);
}
.tv-footer-range-group button.active, .tv-footer-range-group button.on {
  background: color-mix(in srgb, var(--ac) 20%, var(--card));
  color: var(--ac);
  border-color: var(--ac);
}
.tv-footer-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  min-height: 32px;
  padding: 0 12px;
  background: color-mix(in srgb, var(--card) 94%, #000);
  border-top: 1px solid var(--bd);
  overflow-x: auto;
}
.tv-tab-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--mu);
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}
.tv-tab-item:hover {
  background: var(--card);
  color: var(--tx);
}
.tv-tab-item.active {
  background: color-mix(in srgb, var(--ac) 15%, var(--card));
  color: var(--ac);
  border-color: var(--ac);
}
`;

// Insert tvCss into head
if (!html.includes('/* ===== NEPSELPHA & SASTO SHARE TRADINGVIEW WORKSPACE STYLING ===== */')) {
  const headCloseIdx = html.indexOf('</style>');
  if (headCloseIdx === -1) throw new Error('Cannot find </style>');
  html = html.slice(0, headCloseIdx) + '\n' + tvCss + '\n' + html.slice(headCloseIdx);
  console.log('✔ Injected TradingView Workspace CSS');
}


// ============================================================
// 2. RESTRUCTURE #cm MODAL HTML TO TRADINGVIEW WORKSPACE
// ============================================================
const oldCmInnerRegex = /<div id="cm" onclick="if\(event\.target===this\)closeChart\(\)"><div class="cbox">[\s\S]*?<div id="chartBottomBar" style="display:none">/;

const newCmInner = `<div id="cm" onclick="if(event.target===this)closeChart()"><div class="cbox tv-terminal-mode">
  <div class="tv-workspace">
    
    <!-- 1. TOP HEADER (NepseAlpha / Sasto Share TradingView Top Bar) -->
    <header class="tv-header-bar" id="tvTopBar">
      <div class="tv-header-left">
        <!-- Symbol Selector Pill -->
        <button class="tv-sym-pill" onclick="openTvSymbolSearchModal()" title="Search & Switch NEPSE Tickers (Ctrl+K)">
          <span class="tv-sym-badge">NEPSE</span>
          <span id="tvActiveSym" style="font-weight:900;letter-spacing:.3px">NABIL</span>
          <span style="font-size:10px;opacity:0.7">▾</span>
        </button>
        <button class="tv-top-btn" onclick="stepSym(-1)" title="Previous Stock (Arrow Left)">◀</button>
        <button class="tv-top-btn" onclick="stepSym(1)" title="Next Stock (Arrow Right)">▶</button>
        <span class="tv-v-sep"></span>

        <!-- Compare Symbol Button -->
        <button class="tv-top-btn" onclick="compareStock()" title="Compare with another NEPSE Scrip or Sector">
          <span>⊕</span> <span>Compare</span>
        </button>
        <span class="tv-v-sep"></span>

        <!-- Timeframe Selector -->
        <div id="tvTfGroup" style="display:inline-flex;align-items:center;gap:3px"></div>
        <span class="tv-v-sep"></span>

        <!-- Chart Type Dropdown -->
        <div id="tvChartTypeGroup" style="display:inline-flex;align-items:center"></div>
        <span class="tv-v-sep"></span>

        <!-- Templates Dropdown -->
        <div id="tvTemplatesGroup" style="display:inline-flex;align-items:center"></div>
        <span class="tv-v-sep"></span>

        <!-- Core Functions & Formulas Studio Button (Tooltip: Add an indicator) -->
        <button class="tv-top-btn primary" onclick="openTradingViewFormulaSection()" title="Add an indicator (Functions & Formulas Studio)">
          <span style="background:rgba(255,255,255,0.22);padding:1px 5px;border-radius:4px;font-size:10.5px">fx</span>
          <span>Indicator</span>
        </button>

        <!-- Overlays Dropdown Button (KEPT INTACT AS REQUESTED!) -->
        <button id="btnSigMenu" class="tv-top-btn" onclick="toggleSigMenu(event)" title="Technical Overlays & Market Structure Signals">
          <span>⚡</span> <span id="tvOverlayLabel">Overlays ▾</span>
        </button>

        <!-- Scanners Dropdown Button (KEPT INTACT AS REQUESTED!) -->
        <button id="btnScanMenu" class="tv-top-btn" onclick="toggleScannersMenu(event)" title="Multi-Platform AI Pattern Scanners">
          <span>🧭</span> <span>Scanners ▾</span>
        </button>
        <span class="tv-v-sep"></span>

        <!-- xT Session Toggle -->
        <button class="tv-top-btn" onclick="CH.date=CH.date==='ALL'?(cur||'ALL'):'ALL';draw();" title="Toggle Extended Trading Session (All Saved Days vs Selected Day)">
          <span style="font-weight:800">xT</span>
        </button>

        <!-- Dedicated Chart Theme Selector -->
        <button id="btnChartThemeMenu" class="tv-top-btn" onclick="toggleChartThemeMenu(event)" title="Chart Palette & Theme">
          <span>🎨</span> <span>Theme ▾</span>
        </button>

        <!-- Footprint / Order Flow Volume Button -->
        <button class="tv-top-btn" onclick="toggleFootprintView()" title="Toggle Order Flow Delta & Footprint Profile">
          <span>📑</span> <span>Footprint</span>
        </button>

        <!-- Unadj / Adj Price Toggle -->
        <button class="tv-top-btn" id="btnPriceAdj" onclick="togglePriceAdjustment()" title="Adjusted / Unadjusted Price for Dividends">
          <span>📑</span> <span id="tvAdjText">Unadj</span>
        </button>

        <!-- Bar Replay Button -->
        <button class="tv-top-btn" onclick="handleTvAction('replay')" title="Bar Replay Mode">
          <span>◀◀</span> <span>Replay</span>
        </button>

        <!-- Floorsheet Tape Button -->
        <button class="tv-top-btn" onclick="openActiveFloorsheetDirectly()" title="Inspect Executed Trades Tape for this Session" style="color:#10b981">
          <span>📑</span> <span>Floorsheet</span>
        </button>
      </div>

      <div class="tv-header-right">
        <!-- Camera Screenshot Button -->
        <button class="tv-top-btn" onclick="takeTvChartSnapshot()" title="Take a snapshot / Export chart image">
          <span>📷</span>
        </button>

        <!-- Chart Settings / Display Button -->
        <button id="btnDisplayMenu" class="tv-top-btn" onclick="toggleDisplayMenu(event)" title="Chart Properties & Scale Settings">
          <span>⚙️</span>
        </button>

        <!-- Fullscreen Canvas Button -->
        <button class="tv-top-btn" onclick="toggleTvFullscreen()" title="Toggle Fullscreen Chart View">
          <span>⛶</span>
        </button>

        <!-- Close Chart Modal -->
        <button class="tv-top-btn" onclick="closeChart()" style="color:#ef4444;font-weight:900" title="Close Chart (Esc)">
          ✕
        </button>
      </div>
    </header>

    <!-- Popovers for Overlays, Scanners, Themes, Settings -->
    <div id="sigPopover" class="tv-popover" style="display:none"></div>
    <div id="drawPopover" class="tv-popover" style="display:none"></div>
    <div id="scanPopover" class="tv-popover" style="display:none"></div>
    <div id="displayPopover" class="tv-popover" style="display:none"></div>
    <div id="chartThemePopover" class="tv-popover" style="display:none"></div>

    <!-- Hidden compatibility bridge elements -->
    <div id="tools" style="display:none"></div>
    <div class="ch" style="display:none"><input id="csym"><b id="cs"></b></div>

    <!-- 2. MAIN STAGE (Left Dock + Center Canvas Area + Right Dock) -->
    <div class="tv-main-stage">
      
      <!-- LEFT DRAWING DOCK (TradingView Vertical Tools) -->
      <aside class="tv-left-dock" id="tvLeftDock">
        <button class="tv-tool-btn active" id="tool-cursor" onclick="setTvTool('')" title="Crosshair / Normal Cursor (Esc)">➕</button>
        <span class="tv-tool-sep"></span>
        <button class="tv-tool-btn" id="tool-t" onclick="setTvTool('t')" title="Trend Line (Click 2 points)">╱</button>
        <button class="tv-tool-btn" id="tool-h" onclick="setTvTool('h')" title="Horizontal Line (Support / Resistance)">―</button>
        <button class="tv-tool-btn" id="tool-hr" onclick="setTvTool('hr')" title="Horizontal Ray">→Ray</button>
        <button class="tv-tool-btn" id="tool-vl" onclick="setTvTool('vl')" title="Vertical Line (Time Pivot)">|</button>
        <span class="tv-tool-sep"></span>
        <button class="tv-tool-btn" id="tool-f" onclick="setTvTool('f')" title="Fibonacci Retracement (% Fib)">𝄚</button>
        <button class="tv-tool-btn" id="tool-box" onclick="setTvTool('box')" title="Zone / Box (Order block, Supply & Demand)">▭</button>
        <button class="tv-tool-btn" id="tool-meas" onclick="setTvTool('meas')" title="Price & Date Measurement (Ruler)">📏</button>
        <span class="tv-tool-sep"></span>
        <button class="tv-tool-btn" id="tool-long" onclick="setTvTool('long')" title="Long Position Risk-Reward Setup">▲</button>
        <button class="tv-tool-btn" id="tool-short" onclick="setTvTool('short')" title="Short Position Risk-Reward Setup">▼</button>
        <span class="tv-tool-sep"></span>
        <button class="tv-tool-btn" id="tool-magnet" onclick="toggleTvMagnet()" title="Magnet Mode (Snaps to OHLC)">🧲</button>
        <button class="tv-tool-btn" id="tool-hide" onclick="toggleTvHideDrawings()" title="Hide / Show Drawings">👁️</button>
        <button class="tv-tool-btn" onclick="undoShape()" title="Undo Last Drawing (Ctrl+Z)">↩</button>
        <button class="tv-tool-btn" onclick="clearShapes()" title="Remove All Drawings (Trash)" style="color:#ef4444">🗑️</button>
      </aside>

      <!-- CENTER CANVAS AREA -->
      <main class="tv-canvas-center" id="tvCanvasCenter">
        
        <!-- Authentic Canvas Legend (Top Left) -->
        <div class="tv-legend-overlay">
          <div class="tv-legend-title-row">
            <span class="tv-legend-icon">N</span>
            <span id="tvLegendTickerText">NEPAL STOCK EXCHANGE · <b id="tvCanvasSym">NABIL</b> · <span id="tvCanvasTf">1D</span> · Index (nepsealpha.com)</span>
          </div>
          <div class="tv-legend-ohlcv" id="lg"></div>
        </div>

        <!-- Scanner / Signal Banner Area if Active -->
        <div id="cscan" style="display:none;position:absolute;inset:10px 10px auto 10px;z-index:20;max-height:450px;overflow-y:auto;background:var(--card);border:1px solid var(--bd);border-radius:12px;padding:16px;box-shadow:0 12px 32px rgba(0,0,0,0.5)"></div>
        
        <!-- Main Candle Canvas -->
        <div id="mc" style="width:100%;height:100%;min-height:480px;flex:1"></div>
        
        <!-- Oscillators & Indicator Panes -->
        <div id="panes" style="width:100%"></div>

        <!-- Pattern Directives & Scan Badges -->
        <div id="sg" style="display:none"></div>
        <div id="pat" style="display:none"></div>
        <div id="sbar"></div>
        <div id="chips" style="display:none"></div>
        <div id="ip" class="ipn" style="display:none"></div>
      </main>

      <!-- RIGHT UTILITY DOCK (NepseAlpha / Sasto Share Side Panel) -->
      <aside class="tv-right-dock" id="tvRightDock">
        <button class="tv-tool-btn" onclick="toggleTvRightDrawer('watchlist')" title="Watchlist & Stocks (📋)">📋</button>
        <button class="tv-tool-btn" onclick="toggleTvRightDrawer('alerts')" title="Price Alerts (⏰)">⏰</button>
        <button class="tv-tool-btn" onclick="toggleTvRightDrawer('datawindow')" title="Data Window (🗂️)">🗂️</button>
        <button class="tv-tool-btn" onclick="toggleTvRightDrawer('hotlist')" title="Top Movers & Market Breadth (🔥)">🔥</button>
        <button class="tv-tool-btn" onclick="toggleTvRightDrawer('calendar')" title="NEPSE Earnings & Dividend Calendar (📅)">📅</button>
        <span class="tv-tool-sep"></span>
        <button class="tv-tool-btn" onclick="auditCompanyFundamentals(CH.sym)" title="Warren Buffett Value Scorecard & Fundamentals (🏛️)" style="color:#facc15">🏛️</button>
        <button class="tv-tool-btn" onclick="openCouncilForStock(CH.sym)" title="Autonomous AI Council Syndicate (⚖️)" style="color:#a78bfa">⚖️</button>
      </aside>

      <!-- Slide-Out Drawer for Right Dock -->
      <div id="tvRightDrawer" style="display:none;position:absolute;right:44px;top:0;bottom:0;width:320px;background:var(--card);border-left:1px solid var(--bd);box-shadow:-8px 0 24px rgba(0,0,0,0.4);z-index:18;overflow-y:auto;padding:14px"></div>

    </div>

    <!-- 3. FOOTER TIME RANGE BAR (NepseAlpha / TradingView Range Bar) -->
    <footer class="tv-footer-bar">
      <div class="tv-footer-range-group" id="tvBottomRangeBar">
        <!-- Rendered by draw(): 5y, 1y, 6m, 3m, 1m, 5d, 1d, Go to date -->
      </div>
      <div style="display:flex;align-items:center;gap:12px;color:var(--mu);font-size:11px">
        <span id="tvClockDisplay">18:05:20 (UTC+5:45 NST)</span>
        <label style="cursor:pointer;display:inline-flex;align-items:center;gap:3px">
          <input type="checkbox" onchange="CH.scaleMode=this.checked?'percent':'normal';draw()" \${CH.scaleMode==='percent'?'checked':''}> %
        </label>
        <label style="cursor:pointer;display:inline-flex;align-items:center;gap:3px">
          <input type="checkbox" onchange="CH.log=this.checked;draw()" \${CH.log?'checked':''}> log
        </label>
        <button class="tv-top-btn" onclick="if(MC)MC.timeScale().resetTimeScale()" style="height:22px;padding:0 6px;font-size:10.5px">auto</button>
      </div>
    </footer>

    <!-- 4. BOTTOM EXPANDABLE TAB STRIP (NepseAlpha & Sasto Share Bottom Bar) -->
    <div class="tv-footer-tabs">
      <button class="tv-tab-item" onclick="toggleSigMenu(event)">
        <span>Chart Modes</span> <span>↑</span>
      </button>
      <button class="tv-tab-item" onclick="toggleScannersMenu(event)">
        <span>🧭 Scanners</span> <span>↑</span>
      </button>
      <button class="tv-tab-item" onclick="setSigTab('WS');const sg=$('sg');if(sg){sg.style.display='block';sg.scrollIntoView({behavior:'smooth'});}">
        <span>🎯 Trade Signals AI</span> <span>↑</span>
      </button>
      <button class="tv-tab-item" onclick="toggleChartBacktest()">
        <span>⚙️ My Algorithms / Backtest</span> <span>↑</span>
      </button>
      <button class="tv-tab-item" onclick="openCustomIndicatorStudio()">
        <span>✨ Pine Script Studio</span> <span>↑</span>
      </button>
      <button class="tv-tab-item" onclick="openActiveFloorsheetDirectly()">
        <span>📑 Floorsheet Tape</span> <span>↑</span>
      </button>
    </div>

  </div>
</div>
<div id="chartBottomBar" style="display:none">`;

if (oldCmInnerRegex.test(html)) {
  html = html.replace(oldCmInnerRegex, newCmInner);
  console.log('✔ Transformed #cm into TradingView terminal structure');
}


// ============================================================
// 3. JAVASCRIPT CONTROLLERS FOR TRADINGVIEW FUNCTIONS
// ============================================================
const tvControllersJs = `
// ============================================================
// TRADINGVIEW / NEPSELPHA / SASTO SHARE TERMINAL CONTROLLERS
// ============================================================
function updateTvTopHeader() {
  const sym = (CH && CH.sym) || window.curSym || 'NABIL';
  const tf = (CH && CH.tf) || 'D';

  // Update Symbol badge & canvas legend
  if ($('tvActiveSym')) $('tvActiveSym').textContent = sym;
  if ($('tvCanvasSym')) $('tvCanvasSym').textContent = sym;
  if ($('tvCanvasTf')) $('tvCanvasTf').textContent = tf;
  if ($('csym')) $('csym').value = sym;
  if ($('cs')) $('cs').textContent = sym;

  // Timeframes group
  const tfGroup = $('tvTfGroup');
  if (tfGroup) {
    const quickTfs = [['1','1m'],['5','5m'],['15','15m'],['60','1H'],['D','1D']];
    const moreTfs = [['3','3m'],['10','10m'],['30','30m'],['120','2H'],['240','4H'],['W','1W'],['M','1M']];
    tfGroup.innerHTML = quickTfs.map(([k,l]) => 
      \`<button class="tv-top-btn \${tf===k?'active':''}" onclick="setTf('\${k}')">\${l}</button>\`
    ).join('') + \`
      <select onchange="if(this.value){setTf(this.value);this.value='';}" class="tv-top-btn" style="padding:0 4px;font-size:11px" title="More Timeframes">
        <option value="">▾</option>
        \${moreTfs.map(([k,l]) => \`<option value="\${k}" \${tf===k?'selected':''}>\${l}</option>\`).join('')}
      </select>
    \`;
  }

  // Chart Type dropdown
  const ctGroup = $('tvChartTypeGroup');
  if (ctGroup) {
    const curType = (CH && CH.type) || 'candle';
    ctGroup.innerHTML = \`
      <select onchange="CH.type=this.value;draw();" class="tv-top-btn" style="padding:0 6px;font-size:11.5px">
        <option value="candle" \${curType==='candle'?'selected':''}>🕯️ Candles</option>
        <option value="ha" \${curType==='ha'?'selected':''}>Heikin Ashi</option>
        <option value="hollow" \${curType==='hollow'?'selected':''}>Hollow Candles</option>
        <option value="bar" \${curType==='bar'?'selected':''}>OHLC Bars</option>
        <option value="line" \${curType==='line'?'selected':''}>Line</option>
        <option value="area" \${curType==='area'?'selected':''}>Area</option>
      </select>
    \`;
  }

  // Templates dropdown
  const tplGroup = $('tvTemplatesGroup');
  if (tplGroup) {
    tplGroup.innerHTML = \`
      <select onchange="handleTvAction(this.value);this.value='';" class="tv-top-btn" style="padding:0 6px;font-size:11.5px" title="Chart Templates">
        <option value="">⊞ Templates ▾</option>
        <option value="templates_classic">⚡ Template: Classic Swing</option>
        <option value="templates_momentum">⚡ Template: Momentum Breakout</option>
        <option value="templates_reversion">⚡ Template: Mean Reversion</option>
        <option value="templates_smc">⚡ Template: Smart Money Core</option>
        <option value="clear_indicators">✕ Clear All Indicators</option>
      </select>
    \`;
  }

  // Update Overlays count badge
  const activeSigCount = Object.keys(CH && CH.sig || {}).filter(k => CH.sig[k]).length;
  if ($('tvOverlayLabel')) $('tvOverlayLabel').textContent = \`Overlays (\${activeSigCount}) ▾\`;

  // Update clock in footer
  updateTvClock();
}

function updateTvClock() {
  const clockEl = $('tvClockDisplay');
  if (!clockEl) return;
  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kathmandu' });
  clockEl.textContent = timeStr + ' (UTC+5:45 NST)';
}
setInterval(updateTvClock, 1000);

// Symbol Search Modal for TradingView
function openTvSymbolSearchModal() {
  const existing = $('tvSymSearchModal');
  if (existing) { existing.remove(); return; }

  const modal = document.createElement('div');
  modal.id = 'tvSymSearchModal';
  modal.style.cssText = 'position:fixed;inset:0;z-index:9999999;background:rgba(0,0,0,0.7);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px';
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

  const allStocks = (store && cur && store[cur] && store[cur].stocks) ? store[cur].stocks : (typeof LATEST_NEPSE_TODAY_STOCKS !== 'undefined' ? LATEST_NEPSE_TODAY_STOCKS : []);
  
  modal.innerHTML = \`
    <div style="width:min(580px,96vw);background:var(--card);border:1px solid var(--bd);border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,0.6);padding:18px;display:flex;flex-direction:column;gap:12px" onclick="event.stopPropagation()">
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--bd);padding-bottom:10px">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:20px">🔍</span>
          <b style="font-size:15px;color:var(--tx)">Symbol Search (NEPSE Alpha)</b>
        </div>
        <button class="cb" onclick="$('tvSymSearchModal').remove()" style="padding:2px 8px;font-size:14px;cursor:pointer">✕</button>
      </div>

      <input type="text" id="tvSymSearchInput" placeholder="Type stock symbol or name (e.g. NABIL, SCB, EBL)..." style="width:100%;padding:10px 14px;border-radius:10px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);font-size:14px;font-weight:700;outline:none" autocomplete="off" autofocus>

      <div style="max-height:360px;overflow-y:auto;display:flex;flex-direction:column;gap:4px" id="tvSymSearchResults">
        \${allStocks.slice(0, 30).map(s => \`
          <div class="tv-sym-item" onclick="setSym('\${s.sym}');$('tvSymSearchModal').remove();" style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-radius:8px;cursor:pointer;background:var(--bg);border:1px solid var(--bd);transition:.12s">
            <div style="display:flex;align-items:center;gap:8px">
              <span class="tv-sym-badge">\${s.sym}</span>
              <span style="font-size:12.5px;color:var(--tx);font-weight:600">\${s.name || s.sym}</span>
            </div>
            <div style="text-align:right">
              <b style="font-size:12.5px;color:var(--tx)">Rs. \${pf(s.ltp)}</b>
              <span style="font-size:11px;margin-left:6px;color:\${(s.pct||0)>=0?'#10b981':'#ef4444'}">\${(s.pct||0)>=0?'+':''}\${(s.pct||0).toFixed(2)}%</span>
            </div>
          </div>
        \`).join('')}
      </div>
    </div>
  \`;

  document.body.appendChild(modal);
  const input = $('tvSymSearchInput');
  input.focus();
  input.oninput = () => {
    const q = input.value.trim().toUpperCase();
    const filtered = allStocks.filter(s => s.sym.includes(q) || (s.name && s.name.toUpperCase().includes(q)));
    $('tvSymSearchResults').innerHTML = filtered.slice(0, 40).map(s => \`
      <div class="tv-sym-item" onclick="setSym('\${s.sym}');$('tvSymSearchModal').remove();" style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-radius:8px;cursor:pointer;background:var(--bg);border:1px solid var(--bd);transition:.12s">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="tv-sym-badge">\${s.sym}</span>
          <span style="font-size:12.5px;color:var(--tx);font-weight:600">\${s.name || s.sym}</span>
        </div>
        <div style="text-align:right">
          <b style="font-size:12.5px;color:var(--tx)">Rs. \${pf(s.ltp)}</b>
          <span style="font-size:11px;margin-left:6px;color:\${(s.pct||0)>=0?'#10b981':'#ef4444'}">\${(s.pct||0)>=0?'+':''}\${(s.pct||0).toFixed(2)}%</span>
        </div>
      </div>
    \`).join('');
  };
}

// Tool Selection controller for Left Toolbar
function setTvTool(t) {
  setTool(t);
  document.querySelectorAll('#tvLeftDock .tv-tool-btn').forEach(btn => btn.classList.remove('active'));
  const activeBtn = $('tool-' + (t || 'cursor'));
  if (activeBtn) activeBtn.classList.add('active');
  if (typeof toast === 'function' && t) toast('Active Drawing Tool: ' + t.toUpperCase(), 'info');
}

function toggleTvMagnet() {
  if (typeof CH === 'undefined' || !CH) return;
  CH.magnet = !CH.magnet;
  const btn = $('tool-magnet');
  if (btn) btn.classList.toggle('active', !!CH.magnet);
  if (typeof toast === 'function') toast('Magnet Mode: ' + (CH.magnet ? 'ON' : 'OFF'), 'info');
}

function toggleTvHideDrawings() {
  if (typeof CH === 'undefined' || !CH) return;
  CH.hideShapes = !CH.hideShapes;
  const btn = $('tool-hide');
  if (btn) btn.classList.toggle('active', !!CH.hideShapes);
  if (typeof draw === 'function') draw();
  if (typeof toast === 'function') toast('Drawings & Overlays: ' + (CH.hideShapes ? 'HIDDEN' : 'VISIBLE'), 'info');
}

function toggleTvFullscreen() {
  const cbox = document.querySelector('.cbox');
  if (cbox) {
    cbox.classList.toggle('fullscreen-mode');
    if (typeof draw === 'function') setTimeout(draw, 100);
  }
}

function togglePriceAdjustment() {
  window.TV_PRICE_ADJUSTED = !window.TV_PRICE_ADJUSTED;
  const adjText = $('tvAdjText');
  if (adjText) adjText.textContent = window.TV_PRICE_ADJUSTED ? 'Adj' : 'Unadj';
  if (typeof toast === 'function') toast('Price Scale: ' + (window.TV_PRICE_ADJUSTED ? 'Adjusted for Corporate Actions' : 'Unadjusted Raw Tape'), 'info');
}

function toggleFootprintView() {
  if (typeof CH === 'undefined' || !CH) return;
  if (!CH.pn) CH.pn = {};
  if (CH.pn.instflow || CH.pn.buysell) {
    delete CH.pn.instflow;
    delete CH.pn.buysell;
    if (typeof toast === 'function') toast('Footprint Order Flow Pane Removed', 'info');
  } else {
    CH.pn.instflow = [];
    CH.pn.buysell = [];
    if (typeof toast === 'function') toast('Footprint Order Flow Pane Activated!', 'success');
  }
  if (typeof draw === 'function') draw();
}

function takeTvChartSnapshot() {
  const canvas = document.querySelector('#mc canvas');
  if (!canvas) {
    if (typeof toast === 'function') toast('No chart canvas to snapshot.', 'err');
    return;
  }
  try {
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = \`nepse_\${(CH&&CH.sym)||'chart'}_\${new Date().toISOString().slice(0,10)}.png\`;
    a.click();
    if (typeof toast === 'function') toast('Chart Snapshot saved to Downloads!', 'success');
  } catch(e) {
    console.warn('Snapshot error:', e);
  }
}

// Right Slide-out Drawer for Watchlist, Alerts, Data Window, Hotlists, Calendar
function toggleTvRightDrawer(tab) {
  const drawer = $('tvRightDrawer');
  if (!drawer) return;
  if (drawer.style.display === 'block' && drawer.dataset.tab === tab) {
    drawer.style.display = 'none';
    return;
  }

  drawer.dataset.tab = tab;
  drawer.style.display = 'block';

  const sym = (CH && CH.sym) || 'NABIL';
  const allStocks = (store && cur && store[cur] && store[cur].stocks) ? store[cur].stocks : (typeof LATEST_NEPSE_TODAY_STOCKS !== 'undefined' ? LATEST_NEPSE_TODAY_STOCKS : []);

  if (tab === 'watchlist') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:13.5px;color:var(--tx)">📋 Watchlist &amp; Markets</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'" style="padding:2px 7px;font-size:13px">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px">
        \${allStocks.slice(0, 35).map(s => \`
          <div onclick="setSym('\${s.sym}')" style="display:flex;align-items:center;justify-content:space-between;padding:6px 8px;border-radius:6px;background:var(--bg);border:1px solid var(--bd);cursor:pointer;font-size:12px">
            <b>\${s.sym}</b>
            <span>Rs. \${pf(s.ltp)} <small style="color:\${(s.pct||0)>=0?'#10b981':'#ef4444'}">\${(s.pct||0)>=0?'+':''}\${(s.pct||0).toFixed(2)}%</small></span>
          </div>
        \`).join('')}
      </div>
    \`;
  } else if (tab === 'alerts') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:13.5px;color:var(--tx)">⏰ Price Alerts: \${sym}</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'" style="padding:2px 7px;font-size:13px">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <label style="font-size:11px;color:var(--mu)">Target Price (Rs):
          <input type="number" id="tvAlertPrice" value="\${(CC&&CC.length?CC[CC.length-1].close:500)}" style="width:100%;padding:6px;border-radius:6px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);margin-top:4px">
        </label>
        <button class="p" onclick="addChartPriceAlert($('tvAlertPrice').value);$('tvRightDrawer').style.display='none';" style="padding:6px 12px;border-radius:8px;font-weight:800;background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff">🔔 Set Alert Line</button>
      </div>
    \`;
  } else if (tab === 'datawindow') {
    const lastBar = (CC && CC.length) ? CC[CC.length - 1] : { open: 0, high: 0, low: 0, close: 0, volume: 0 };
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:13.5px;color:var(--tx)">🗂️ Data Window: \${sym}</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'" style="padding:2px 7px;font-size:13px">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;font-family:monospace">
        <div>Open: <b>Rs. \${pf(lastBar.open)}</b></div>
        <div>High: <b style="color:#10b981">Rs. \${pf(lastBar.high)}</b></div>
        <div>Low: <b style="color:#ef4444">Rs. \${pf(lastBar.low)}</b></div>
        <div>Close: <b>Rs. \${pf(lastBar.close)}</b></div>
        <div>Volume: <b>\${nf(lastBar.volume)}</b></div>
      </div>
    \`;
  } else if (tab === 'hotlist') {
    const gainers = [...allStocks].sort((a,b) => (b.pct||0) - (a.pct||0)).slice(0, 8);
    const losers = [...allStocks].sort((a,b) => (a.pct||0) - (b.pct||0)).slice(0, 8);
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:13.5px;color:var(--tx)">🔥 Top Movers</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'" style="padding:2px 7px;font-size:13px">✕</button>
      </div>
      <div style="font-size:11px;font-weight:800;color:#10b981;margin-bottom:4px">TOP GAINERS:</div>
      \${gainers.map(s => \`<div onclick="setSym('\${s.sym}')" style="display:flex;justify-content:space-between;padding:4px;cursor:pointer;font-size:11.5px"><span>\${s.sym}</span><span style="color:#10b981">+\${(s.pct||0).toFixed(2)}%</span></div>\`).join('')}
      <div style="font-size:11px;font-weight:800;color:#ef4444;margin:10px 0 4px">TOP LOSERS:</div>
      \${losers.map(s => \`<div onclick="setSym('\${s.sym}')" style="display:flex;justify-content:space-between;padding:4px;cursor:pointer;font-size:11.5px"><span>\${s.sym}</span><span style="color:#ef4444">\${(s.pct||0).toFixed(2)}%</span></div>\`).join('')}
    \`;
  } else if (tab === 'calendar') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:13.5px;color:var(--tx)">📅 NEPSE Calendar</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'" style="padding:2px 7px;font-size:13px">✕</button>
      </div>
      <p style="font-size:11.5px;color:var(--mu);margin-bottom:10px">Upcoming Book Closures &amp; AGMs (Source: Sasto Share &amp; NEPSE)</p>
      <div style="display:flex;flex-direction:column;gap:6px;font-size:12px">
        <div style="padding:8px;background:var(--bg);border-radius:8px;border:1px solid var(--bd)">
          <b>NABIL</b>: FY 2080/81 AGM (10% Cash) - Book Close: 2081-09-08
        </div>
        <div style="padding:8px;background:var(--bg);border-radius:8px;border:1px solid var(--bd)">
          <b>SCB</b>: FY 2080/81 AGM (19% Cash + 6.5% Bonus) - Book Close: 2081-08-28
        </div>
        <div style="padding:8px;background:var(--bg);border-radius:8px;border:1px solid var(--bd)">
          <b>EBL</b>: FY 2080/81 AGM (10% Bonus + 5.53% Cash) - Book Close: 2081-06-25
        </div>
      </div>
    \`;
  }
}

// Hook into draw() to update TradingView Header
const origUi = window.ui;
window.ui = function() {
  if (typeof origUi === 'function') origUi();
  updateTvTopHeader();
};
`;

// Insert tvControllersJs right before window.openChartMenu = openChartMenu;
const targetMarker = 'window.openChartMenu = openChartMenu;';
const targetPos = html.indexOf(targetMarker);
if (targetPos === -1) throw new Error('Cannot find targetMarker: window.openChartMenu = openChartMenu;');
html = html.slice(0, targetPos) + tvControllersJs + '\n\n' + html.slice(targetPos);
console.log('✔ Injected TradingView controllers into script');

// Also update openChart to call updateTvTopHeader
const openChartInitTarget = "if (typeof ipBuild === 'function') ipBuild();";
if (html.includes(openChartInitTarget)) {
  html = html.replace(openChartInitTarget, "if (typeof ipBuild === 'function') ipBuild();\n  if (typeof updateTvTopHeader === 'function') updateTvTopHeader();");
  console.log('✔ Wired updateTvTopHeader into openChart');
}

// Write out to index.html
fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', html, 'utf8');
console.log('✔ Successfully saved upgraded index.html, size:', html.length);
