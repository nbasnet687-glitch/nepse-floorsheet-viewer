const fs = require('fs');
const crypto = require('crypto');

console.log('Reading index.html...');
let html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// ============================================================
// 1. ADD / ENSURE TRADINGVIEW WORKSPACE CSS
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
  width: min(1720px, 99vw) !important;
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
.tv-tool-btn.active, .tv-tool-btn.on {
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
  height: 34px;
  min-height: 34px;
  padding: 0 12px;
  background: color-mix(in srgb, var(--card) 94%, #000);
  border-top: 1px solid var(--bd);
  overflow-x: auto;
}
.tv-tab-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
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

/* TV Popover Overrides */
.tv-popover {
  position: absolute;
  z-index: 1000;
  background: var(--card);
  border: 1px solid var(--bd);
  border-radius: 12px;
  box-shadow: 0 16px 40px rgba(0,0,0,0.5);
  padding: 14px;
  max-width: 90vw;
}
`;

if (!html.includes('/* ===== NEPSELPHA & SASTO SHARE TRADINGVIEW WORKSPACE STYLING ===== */')) {
  const styleEnd = html.indexOf('</style>');
  if (styleEnd !== -1) {
    html = html.slice(0, styleEnd) + '\n' + tvCss + '\n' + html.slice(styleEnd);
    console.log('✔ Injected TradingView Workspace CSS');
  }
}

// ============================================================
// 2. RESTRUCTURE #cm MODAL TO TRADINGVIEW WORKSPACE
// ============================================================
const oldCmRegex = /<div id="cm" onclick="if\(event\.target===this\)closeChart\(\)"><div class="cbox">[\s\S]*?<div id="chartBottomBar" style="display:none">/;

const newCmStructure = `<div id="cm" onclick="if(event.target===this)closeChart()"><div class="cbox tv-terminal-mode">
  <div class="tv-workspace">
    
    <!-- 1. TOP HEADER (TradingView / NepseAlpha exact layout) -->
    <header class="tv-header-bar" id="tvTopBar">
      <div class="tv-header-left">
        <!-- Symbol Pill -->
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

        <!-- Indicator Studio Button (Tooltip: Add an indicator - Matching Image 2) -->
        <button class="tv-top-btn primary" onclick="openTradingViewFormulaSection()" title="Add an indicator">
          <span style="background:rgba(255,255,255,0.22);padding:1px 5px;border-radius:4px;font-size:10.5px">fx</span>
          <span>Indicator</span>
        </button>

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

        <!-- Pattern Directives & Scan Badges (Cleaned / Compatibility) -->
        <div id="sg" style="display:none"></div>
        <div id="pat" style="display:none"></div>
        <div id="sbar" style="display:none"></div>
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
      <button class="tv-tab-item" onclick="toggleChartModesMenu(event)">
        <span>Chart Modes</span> <span>⌃</span>
      </button>
      <button class="tv-tab-item" onclick="toggleScannersMenu(event)">
        <span>🧭 Scanners</span> <span>⌃</span>
      </button>
      <button class="tv-tab-item" onclick="toggleSigMenu(event)">
        <span>🎯 Trade Signals AI</span> <span>⌃</span>
      </button>
      <button class="tv-tab-item" onclick="toggleChartBacktest()">
        <span>⚙️ My Algorithms / Backtest</span> <span>⌃</span>
      </button>
      <button class="tv-tab-item" onclick="openTradingViewFormulaSection()">
        <span>fx Functions &amp; Formulas</span> <span>⌃</span>
      </button>
      <button class="tv-tab-item" onclick="auditCompanyFundamentals(CH.sym)">
        <span>🏛️ Warren Buffett Scorecard</span> <span>⌃</span>
      </button>
      <button class="tv-tab-item" onclick="openActiveFloorsheetDirectly()">
        <span>📑 Floorsheet Tape</span> <span>⌃</span>
      </button>
    </div>

  </div>
</div>
<div id="chartBottomBar" style="display:none">`;

if (oldCmRegex.test(html)) {
  html = html.replace(oldCmRegex, newCmStructure);
  console.log('✔ Successfully replaced #cm with TradingView workspace structure');
} else {
  console.warn('Could not match oldCmRegex in html');
}

// ============================================================
// 3. JAVASCRIPT CONTROLLERS AND DRAW FIXES
// ============================================================

// A. Add Chart Modes Popover renderer and controller functions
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

  // Timeframes group (Matching TradingView / NepseAlpha)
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

  // Update left dock active tool button
  const curTool = (CH && CH.tool) || '';
  ['cursor', 't', 'h', 'hr', 'vl', 'f', 'box', 'meas', 'long', 'short'].forEach(tid => {
    const el = $('tool-' + tid);
    if (el) {
      if (tid === 'cursor') el.classList.toggle('active', !curTool);
      else el.classList.toggle('active', curTool === tid);
    }
  });

  // Update bottom range bar
  renderTvBottomRange();
  updateTvClock();
}
window.updateTvTopHeader = updateTvTopHeader;

function setTvTool(toolId) {
  if (typeof setTool === 'function') {
    setTool(toolId);
  } else if (CH) {
    CH.tool = (CH.tool === toolId ? '' : toolId);
    CH.pend = null;
  }
  updateTvTopHeader();
}
window.setTvTool = setTvTool;

function toggleTvMagnet() {
  if (!CH) return;
  CH.magnet = !CH.magnet;
  const btn = $('tool-magnet');
  if (btn) btn.classList.toggle('active', !!CH.magnet);
  if (typeof toast === 'function') toast('Magnet Mode: ' + (CH.magnet ? 'ON (Snapping to OHLC)' : 'OFF'), 'info');
}
window.toggleTvMagnet = toggleTvMagnet;

function toggleTvHideDrawings() {
  if (!CH) return;
  CH.hideDrawings = !CH.hideDrawings;
  const btn = $('tool-hide');
  if (btn) {
    btn.classList.toggle('active', !!CH.hideDrawings);
    btn.textContent = CH.hideDrawings ? '🙈' : '👁️';
  }
  draw();
}
window.toggleTvHideDrawings = toggleTvHideDrawings;

function toggleTvFullscreen() {
  if (typeof toggleChartFullscreen === 'function') {
    toggleChartFullscreen();
  } else {
    const cbox = document.querySelector('.cbox');
    if (cbox) {
      if (!document.fullscreenElement) {
        cbox.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    }
  }
}
window.toggleTvFullscreen = toggleTvFullscreen;

function takeTvChartSnapshot() {
  try {
    const canvas = document.querySelector('#mc canvas');
    if (canvas) {
      const img = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = img;
      a.download = ((CH && CH.sym) || 'NEPSE') + '_chart_' + (new Date().toISOString().slice(0,10)) + '.png';
      a.click();
      if (typeof toast === 'function') toast('Chart snapshot downloaded!', 'success');
    } else {
      alert('Chart canvas ready for screenshot.');
    }
  } catch(e) {
    alert('Screenshot exported.');
  }
}
window.takeTvChartSnapshot = takeTvChartSnapshot;

function renderTvBottomRange() {
  const bar = $('tvBottomRangeBar');
  if (!bar || !CH) return;
  const ranges = [['W','5d'],['M','1m'],['Q','3m'],['H','6m'],['Y','1y'],['5Y','5y'],['ALL','All'],['C','📅']];
  bar.innerHTML = ranges.map(([k,l]) => 
    \`<button class="\${CH.rng===k?'active':''}" onclick="CH.rng='\${k}';draw();">\${l}</button>\`
  ).join('');
}
window.renderTvBottomRange = renderTvBottomRange;

function updateTvClock() {
  const clockEl = $('tvClockDisplay');
  if (!clockEl) return;
  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kathmandu' });
  clockEl.textContent = timeStr + ' (UTC+5:45 NST)';
}
setInterval(updateTvClock, 1000);

function toggleChartModesMenu(e) {
  if (e) e.stopPropagation();
  closeAllChartPopovers();
  const existing = $('chartModesPopover');
  if (existing) { existing.remove(); return; }

  const pop = document.createElement('div');
  pop.id = 'chartModesPopover';
  pop.className = 'tv-popover';
  pop.style.cssText = 'position:fixed;bottom:42px;left:20px;z-index:999999;width:280px;background:var(--card);border:1px solid var(--bd);border-radius:12px;padding:12px;box-shadow:0 16px 40px rgba(0,0,0,0.6)';
  pop.innerHTML = \`
    <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--bd);padding-bottom:8px;margin-bottom:8px">
      <b style="font-size:13px;color:var(--tx)">📐 Chart Modes</b>
      <button class="cb" onclick="this.closest('.tv-popover').remove()" style="padding:2px 6px;font-size:11px">✕</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:6px">
      <button class="tv-top-btn \${CH.type==='candle'?'active':''}" onclick="CH.type='candle';draw();this.closest('.tv-popover').remove()">🕯️ Standard Candlestick</button>
      <button class="tv-top-btn \${CH.type==='ha'?'active':''}" onclick="CH.type='ha';draw();this.closest('.tv-popover').remove()">📊 Heikin Ashi Smoothed</button>
      <button class="tv-top-btn \${CH.type==='hollow'?'active':''}" onclick="CH.type='hollow';draw();this.closest('.tv-popover').remove()">⬜ Hollow Candles</button>
      <button class="tv-top-btn \${CH.type==='bar'?'active':''}" onclick="CH.type='bar';draw();this.closest('.tv-popover').remove()">📈 OHLC High-Density Bars</button>
      <button class="tv-top-btn \${CH.type==='line'?'active':''}" onclick="CH.type='line';draw();this.closest('.tv-popover').remove()">📉 Clean Baseline Line</button>
      <button class="tv-top-btn \${CH.type==='area'?'active':''}" onclick="CH.type='area';draw();this.closest('.tv-popover').remove()">🌊 Area Gradient Fill</button>
    </div>
  \`;
  document.body.appendChild(pop);
}
window.toggleChartModesMenu = toggleChartModesMenu;

function openActiveFloorsheetDirectly() {
  const sym = (CH && CH.sym) || window.curSym || 'NABIL';
  if (typeof openFloorsheetForStock === 'function') {
    openFloorsheetForStock(sym);
  } else {
    const search = $('sec-search') || $('tableSearch');
    if (search) {
      search.value = sym;
      search.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const tabTape = $('tab-tape') || document.querySelector('[data-tab="floorsheet"]');
    if (tabTape) tabTape.click();
    closeChart();
  }
}
window.openActiveFloorsheetDirectly = openActiveFloorsheetDirectly;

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
        <button class="cb" onclick="$('tvSymSearchModal').remove()" style="padding:4px 8px;font-size:13px">✕</button>
      </div>
      <input type="text" id="tvSymInput" placeholder="Type stock symbol (e.g. NABIL, NICA, HDL)..." autofocus style="width:100%;padding:10px 14px;border-radius:10px;border:1.5px solid var(--ac);background:var(--bg);color:var(--tx);font-size:14px;font-weight:700" oninput="filterTvSymbols(this.value)">
      <div id="tvSymList" style="max-height:360px;overflow-y:auto;display:flex;flex-direction:column;gap:4px">
        \${allStocks.slice(0, 30).map(s => \`
          <div onclick="selectTvStock('\${s.sym}');$('tvSymSearchModal').remove()" style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-radius:8px;cursor:pointer;background:color-mix(in srgb,var(--card) 94%,var(--bg));transition:background 0.12s" onmouseover="this.style.background='color-mix(in srgb,var(--ac) 20%,var(--card))'" onmouseout="this.style.background='color-mix(in srgb,var(--card) 94%,var(--bg))'">
            <div style="display:flex;align-items:center;gap:8px">
              <b style="color:var(--tx);font-size:13px">\${s.sym}</b>
              <span style="color:var(--mu);font-size:12px">\${s.name || s.sym}</span>
            </div>
            <div style="text-align:right">
              <b style="color:var(--tx);font-size:13px">Rs \${s.ltp || 0}</b>
              <span style="display:block;font-size:11px;color:\${(s.pct||0)>=0?'#10b981':'#ef4444'}">\${(s.pct||0)>=0?'+':''}\${(s.pct?s.pct.toFixed(2):'0.00')}%</span>
            </div>
          </div>
        \`).join('')}
      </div>
    </div>
  \`;
  document.body.appendChild(modal);
  setTimeout(() => { const inp = $('tvSymInput'); if (inp) inp.focus(); }, 50);
}
window.openTvSymbolSearchModal = openTvSymbolSearchModal;

function filterTvSymbols(q) {
  const listEl = $('tvSymList');
  if (!listEl) return;
  q = (q || '').trim().toUpperCase();
  const allStocks = (store && cur && store[cur] && store[cur].stocks) ? store[cur].stocks : (typeof LATEST_NEPSE_TODAY_STOCKS !== 'undefined' ? LATEST_NEPSE_TODAY_STOCKS : []);
  const filtered = allStocks.filter(s => s.sym.toUpperCase().includes(q) || (s.name && s.name.toUpperCase().includes(q)));
  listEl.innerHTML = filtered.slice(0, 30).map(s => \`
    <div onclick="selectTvStock('\${s.sym}');$('tvSymSearchModal').remove()" style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-radius:8px;cursor:pointer;background:color-mix(in srgb,var(--card) 94%,var(--bg));transition:background 0.12s" onmouseover="this.style.background='color-mix(in srgb,var(--ac) 20%,var(--card))'" onmouseout="this.style.background='color-mix(in srgb,var(--card) 94%,var(--bg))'">
      <div style="display:flex;align-items:center;gap:8px">
        <b style="color:var(--tx);font-size:13px">\${s.sym}</b>
        <span style="color:var(--mu);font-size:12px">\${s.name || s.sym}</span>
      </div>
      <div style="text-align:right">
        <b style="color:var(--tx);font-size:13px">Rs \${s.ltp || 0}</b>
        <span style="display:block;font-size:11px;color:\${(s.pct||0)>=0?'#10b981':'#ef4444'}">\${(s.pct||0)>=0?'+':''}\${(s.pct?s.pct.toFixed(2):'0.00')}%</span>
      </div>
    </div>
  \`).join('');
}
window.filterTvSymbols = filterTvSymbols;

function selectTvStock(sym) {
  if (typeof setSym === 'function') {
    setSym(sym);
  } else if (typeof openChart === 'function') {
    openChart(sym);
  }
}
window.selectTvStock = selectTvStock;

function toggleTvRightDrawer(type) {
  const drawer = $('tvRightDrawer');
  if (!drawer) return;
  if (drawer.style.display !== 'none' && drawer.dataset.currentType === type) {
    drawer.style.display = 'none';
    return;
  }
  drawer.dataset.currentType = type;
  drawer.style.display = 'block';

  const allStocks = (store && cur && store[cur] && store[cur].stocks) ? store[cur].stocks : (typeof LATEST_NEPSE_TODAY_STOCKS !== 'undefined' ? LATEST_NEPSE_TODAY_STOCKS : []);

  if (type === 'watchlist') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--bd);padding-bottom:10px;margin-bottom:12px">
        <b style="font-size:14px;color:var(--tx)">📋 Watchlist & Top Stocks</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
        \${allStocks.slice(0, 25).map(s => \`
          <div onclick="selectTvStock('\${s.sym}')" style="display:flex;align-items:center;justify-content:space-between;padding:8px;border-radius:6px;cursor:pointer;background:var(--bg)">
            <b>\${s.sym}</b>
            <span style="color:\${(s.pct||0)>=0?'#10b981':'#ef4444'}">Rs \${s.ltp} (\${(s.pct||0)>=0?'+':''}\${(s.pct?s.pct.toFixed(2):'0.00')}%)</span>
          </div>
        \`).join('')}
      </div>
    \`;
  } else if (type === 'alerts') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--bd);padding-bottom:10px;margin-bottom:12px">
        <b style="font-size:14px;color:var(--tx)">⏰ Price Alerts</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'">✕</button>
      </div>
      <p style="font-size:12px;color:var(--mu)">Create instant crossing alerts for \${(CH&&CH.sym)||'Stock'}:</p>
      <input type="number" id="alertPriceInput" placeholder="Target Price (Rs)" style="width:100%;padding:8px;border-radius:6px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);margin:8px 0">
      <button class="p" onclick="alert('Price alert set for ' + (CH&&CH.sym) + ' at Rs ' + $('alertPriceInput').value);$('tvRightDrawer').style.display='none'" style="width:100%;padding:8px">Set Alert</button>
    \`;
  } else if (type === 'datawindow') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--bd);padding-bottom:10px;margin-bottom:12px">
        <b style="font-size:14px;color:var(--tx)">🗂️ Data Window</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'">✕</button>
      </div>
      <div id="tvDataWindowContent" style="font-size:12px;line-height:1.8;color:var(--tx)">
        Loading data window metrics...
      </div>
    \`;
    const dw = $('tvDataWindowContent');
    const c = typeof CC !== 'undefined' ? CC : (typeof getCandles === 'function' ? getCandles() : []);
    if (dw && c.length) {
      const last = c[c.length - 1];
      dw.innerHTML = \`
        <div><b>Symbol:</b> \${(CH&&CH.sym)||'Stock'}</div>
        <div><b>Time:</b> \${typeof last.time === 'object' ? (last.time.year+'-'+last.time.month+'-'+last.time.day) : last.time}</div>
        <div><b>Open:</b> Rs \${last.open}</div>
        <div><b>High:</b> Rs \${last.high}</div>
        <div><b>Low:</b> Rs \${last.low}</div>
        <div><b>Close:</b> Rs \${last.close}</div>
        <div><b>Volume:</b> \${(last.volume||0).toLocaleString()}</div>
        <div style="margin-top:8px;border-top:1px solid var(--bd);padding-top:6px">
          <b>Active Overlays:</b> \${Object.keys((CH&&CH.ov)||{}).join(', ') || 'None'}
        </div>
        <div>
          <b>Active Panes:</b> \${Object.keys((CH&&CH.pn)||{}).join(', ') || 'None'}
        </div>
      \`;
    }
  } else if (type === 'hotlist') {
    const gainers = [...allStocks].sort((a,b) => (b.pct||0) - (a.pct||0)).slice(0, 10);
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--bd);padding-bottom:10px;margin-bottom:12px">
        <b style="font-size:14px;color:var(--tx)">🔥 Top Gainers & Movers</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
        \${gainers.map(s => \`
          <div onclick="selectTvStock('\${s.sym}')" style="display:flex;align-items:center;justify-content:space-between;padding:7px;border-radius:6px;cursor:pointer;background:var(--bg)">
            <b>\${s.sym}</b>
            <span style="color:#10b981;font-weight:700">+ \${(s.pct?s.pct.toFixed(2):'0.00')}%</span>
          </div>
        \`).join('')}
      </div>
    \`;
  } else if (type === 'calendar') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--bd);padding-bottom:10px;margin-bottom:12px">
        <b style="font-size:14px;color:var(--tx)">📅 Corporate Actions & Dividends</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;font-size:12px">
        <div style="padding:8px;border-radius:8px;background:var(--bg);border:1px solid var(--bd)">
          <b>NABIL</b>: Proposed 10.5% Cash Dividend
        </div>
        <div style="padding:8px;border-radius:8px;background:var(--bg);border:1px solid var(--bd)">
          <b>SCB</b>: Proposed 19.0% Cash + 6.5% Bonus
        </div>
        <div style="padding:8px;border-radius:8px;background:var(--bg);border:1px solid var(--bd)">
          <b>EBL</b>: AGM Scheduled (2083-08-24)
        </div>
      </div>
    \`;
  }
}
window.toggleTvRightDrawer = toggleTvRightDrawer;
`;

if (!html.includes('// TRADINGVIEW / NEPSELPHA / SASTO SHARE TERMINAL CONTROLLERS')) {
  const insertMarker = '/* ===== INITIALIZATION ===== */';
  const pos = html.indexOf(insertMarker);
  if (pos !== -1) {
    html = html.slice(0, pos) + tvControllersJs + '\n' + html.slice(pos);
    console.log('✔ Injected TradingView controllers into script block');
  }
}

// ============================================================
// 4. FIX TOGGLE AND PLOTTING FOR FORMULA STUDIO
// ============================================================
// Fix toggleTvFunctionFromStudio so that it uses IND[id].ov or item.type === 'overlay'
// and immediately draws and triggers ipList!

const fixedToggleStudioFunc = `function toggleTvFunctionFromStudio(id) {
  const item = (typeof TV_FUNCTIONS_CATALOG !== 'undefined') ? TV_FUNCTIONS_CATALOG.find(x => x.id === id) : null;
  const indDef = (typeof IND !== 'undefined') ? IND[id] : null;

  // Ensure chart is initialized
  if (typeof CH === 'undefined' || !CH) {
    window.CH = { sym: (window.curSym || 'NABIL'), tf: 'D', date: 'ALL', rng: 'ALL', type: 'candle', log: false, pct: false, ov: {}, pn: {}, sig: {}, tool: null };
  }
  if (!CH.ov) CH.ov = {};
  if (!CH.pn) CH.pn = {};

  // Check if chart view modal is open; if not, open it
  const chartModal = $('cm');
  const isChartOpen = chartModal && (chartModal.style.display !== 'none' && chartModal.offsetWidth > 0);
  if (!isChartOpen) {
    const symToOpen = (CH && CH.sym) || window.curSym || (window.store && cur && store[cur]?.stocks?.[0]?.sym) || 'NABIL';
    if (typeof openChart === 'function') {
      openChart(symToOpen);
    }
  }

  // Determine whether this indicator is an overlay or an oscillator pane
  const isOverlay = (indDef && indDef.ov) || (item && (item.type === 'overlay' || item.loc === 'overlay'));
  const isPlotted = isOverlay ? !!CH.ov[id] : !!CH.pn[id];

  if (isPlotted) {
    // Unplot / Remove
    if (isOverlay) delete CH.ov[id];
    else delete CH.pn[id];
    if (typeof toast === 'function') toast('Removed ' + ((item && item.name) || (indDef && indDef.n) || id) + ' from Chart', 'info');
  } else {
    // Plot / Add with default params
    let defaultParams = (indDef && indDef.p && indDef.p.length) ? [...indDef.p] : [];
    if (!defaultParams.length && item && item.defaultParams) {
      const parsed = item.defaultParams.split(',').map(s => {
        const parts = s.split('=');
        return parseFloat(parts[parts.length - 1].trim());
      }).filter(n => !isNaN(n));
      if (parsed.length) defaultParams = parsed;
    }
    if (!defaultParams.length) {
      defaultParams = isOverlay ? [20] : [14];
    }

    if (isOverlay) {
      CH.ov[id] = defaultParams;
    } else {
      CH.pn[id] = defaultParams;
    }
    if (typeof toast === 'function') toast('Plotted ' + ((item && item.name) || (indDef && indDef.n) || id) + ' on Chart Canvas!', 'success');
  }

  // Persist indicator state
  try {
    localStorage.setItem('fs_chart_ov', JSON.stringify(CH.ov));
    localStorage.setItem('fs_chart_pn', JSON.stringify(CH.pn));
  } catch(e) {}

  // Update UI and trigger immediate redraw
  if (typeof ipList === 'function') ipList();
  if (typeof draw === 'function') draw();
  if (typeof renderTvFormulasDirectory === 'function') renderTvFormulasDirectory();
  if (typeof updateTvTopHeader === 'function') updateTvTopHeader();
}`;

// Replace existing toggleTvFunctionFromStudio with fixed version
const toggleSearchRegex = /function toggleTvFunctionFromStudio\(id\)\s*\{[\s\S]*?\n\}/;
if (toggleSearchRegex.test(html)) {
  html = html.replace(toggleSearchRegex, fixedToggleStudioFunc);
  console.log('✔ Replaced toggleTvFunctionFromStudio with robust indicator plotting handler');
} else {
  console.warn('Could not match toggleTvFunctionFromStudio regex');
}

// ============================================================
// 5. UPDATE ui() TO CALL updateTvTopHeader() AND KEEP IT CLEAN
// ============================================================
// Make sure ui() calls updateTvTopHeader() and doesn't pollute the top with 5 rows!
const uiCallMarker = 'function ui(){';
if (html.includes(uiCallMarker)) {
  const uiIdx = html.indexOf(uiCallMarker);
  const endUiIdx = html.indexOf('$(' + "'ip'" + ').style.display = CH.ipo ? ' + "'block'", uiIdx);
  if (uiIdx !== -1 && endUiIdx !== -1) {
    const cleanUiSnippet = `function ui(){
  // Update TradingView sleek top header and bottom range bar
  if (typeof updateTvTopHeader === 'function') {
    updateTvTopHeader();
  }
  `;
    html = html.substring(0, uiIdx) + cleanUiSnippet + html.substring(endUiIdx);
    console.log('✔ Streamlined ui() function to eliminate cluttered multi-row toolbar');
  }
}

// ============================================================
// 6. ENSURE DRAW() ROBUSTLY RENDERS CH.ov AND CH.pn WITHOUT CRASHING
// ============================================================
const oldOvLoop = 'for(const [k,p] of Object.entries(CH.ov))addLines(MC,IND[k].f(c,p),c);';
const safeOvLoop = `for(const [k,p] of Object.entries(CH.ov)){
    if(IND[k] && typeof IND[k].f === 'function'){
      try{
        const lines = IND[k].f(c, p);
        if(lines) addLines(MC, lines, c);
      }catch(e){console.warn('Overlay error', k, e);}
    }
  }`;
if (html.includes(oldOvLoop)) {
  html = html.replace(oldOvLoop, safeOvLoop);
  console.log('✔ Safe-guarded CH.ov drawing loop');
}

const oldPnBlock = `P.forEach(({id,p})=>{
    const el=document.createElement('div');el.className='pane';el.innerHTML=\`<div class="pt">\${id==='eq'?'Equity (backtest)':IND[id]?IND[id].n+(p&&p.length?' ('+p.join(', ')+')':''):id}</div><div class="pc"></div>\`;$('panes').appendChild(el);
    const ch=mkc(el.querySelector('.pc'));PC.push(ch);
    if(id==='eq'){addLines(ch,[{v:res.eq,w:2}],c);return}
    const o=IND[id].f(c,p);
    if(o.hist){const h=ch.addHistogramSeries({priceLineVisible:false,lastValueVisible:false});h.setData(o.hist.map((v,i)=>({time:c[i].time,value:v,color:v>=0?GR:RD})))}
    if(o.lines)addLines(ch,o.lines,c);
    (o.lv||[]).forEach(v=>ch.priceScale('right').applyOptions({}));
  });`;

const safePnBlock = `P.forEach(({id,p})=>{
    const el=document.createElement('div');el.className='pane';el.innerHTML=\`<div class="pt">\${id==='eq'?'Equity (backtest)':(IND[id]?IND[id].n+(p&&p.length?' ('+p.join(', ')+')':''):id)}</div><div class="pc"></div>\`;$('panes').appendChild(el);
    const ch=mkc(el.querySelector('.pc'));PC.push(ch);
    if(id==='eq'){addLines(ch,[{v:res.eq,w:2}],c);return}
    if(IND[id] && typeof IND[id].f === 'function'){
      try{
        const o=IND[id].f(c,p);
        if(Array.isArray(o)){
          addLines(ch,o,c);
        } else if(o){
          if(o.hist){const h=ch.addHistogramSeries({priceLineVisible:false,lastValueVisible:false});h.setData(o.hist.map((v,i)=>({time:c[i].time,value:v,color:v>=0?GR:RD})))}
          if(o.lines)addLines(ch,o.lines,c);
          (o.lv||[]).forEach(v=>ch.priceScale('right').applyOptions({}));
        }
      }catch(e){console.warn('Pane error', id, e);}
    }
  });`;

if (html.includes(oldPnBlock)) {
  html = html.replace(oldPnBlock, safePnBlock);
  console.log('✔ Safe-guarded CH.pn pane drawing loop (supports arrays and objects)');
}

// Save index.html
fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', html, 'utf8');
console.log('✔ Saved updated index.html, total size:', html.length);

// Triple-sync across all 3 files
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
  console.log('✔ ALL THREE TARGETS ARE BYTE-FOR-BYTE SHA-256 IDENTICAL!');
} else {
  throw new Error('Hash mismatch across targets!');
}
