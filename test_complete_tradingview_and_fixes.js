const fs = require('fs');

console.log('--- Verifying Complete NepseAlpha / Sasto Share TradingView Upgrade & Fixes ---');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

let errors = [];

// 1. Check TradingView Workspace Elements
const requiredTvClasses = [
  'tv-workspace',
  'tv-terminal-mode',
  'tv-header-bar',
  'tv-main-stage',
  'tv-left-dock',
  'tv-canvas-center',
  'tv-legend-overlay',
  'tv-right-dock',
  'tv-footer-bar',
  'tv-footer-tabs'
];

requiredTvClasses.forEach(cls => {
  if (!html.includes(cls)) {
    errors.push('Missing CSS/HTML class: ' + cls);
  }
});

// 2. Check Top Bar Controls
const requiredControls = [
  'tvActiveSym',
  'openTvSymbolSearchModal',
  'stepSym(-1)',
  'stepSym(1)',
  'compareStock()',
  'tvTfGroup',
  'tvChartTypeGroup',
  'tvTemplatesGroup',
  'openTradingViewFormulaSection',
  'tvOverlayLabel',
  'handleTvAction',
  'togglePriceAdjustment',
  'toggleFootprintView',
  'takeTvChartSnapshot',
  'toggleTvFullscreen'
];

requiredControls.forEach(ctrl => {
  if (!html.includes(ctrl)) {
    errors.push('Missing Top Bar control: ' + ctrl);
  }
});

// 3. Check Left Drawing Dock Tools
const requiredDrawingTools = [
  "setTvTool('')",
  "setTvTool('t')",
  "setTvTool('h')",
  "setTvTool('hr')",
  "setTvTool('vl')",
  "setTvTool('f')",
  "setTvTool('box')",
  "setTvTool('meas')",
  "setTvTool('long')",
  "setTvTool('short')",
  "toggleTvMagnet()",
  "toggleTvHideDrawings()",
  "undoShape()",
  "clearShapes()"
];

requiredDrawingTools.forEach(tool => {
  if (!html.includes(tool)) {
    errors.push('Missing Left Drawing Dock tool: ' + tool);
  }
});

// 4. Check Right Utility Dock Drawers
const requiredRightTools = [
  "toggleTvRightDrawer('watchlist')",
  "toggleTvRightDrawer('alerts')",
  "toggleTvRightDrawer('datawindow')",
  "toggleTvRightDrawer('hotlist')",
  "toggleTvRightDrawer('calendar')",
  "auditCompanyFundamentals",
  "openCouncilForStock"
];

requiredRightTools.forEach(rt => {
  if (!html.includes(rt)) {
    errors.push('Missing Right Utility Dock button: ' + rt);
  }
});

// 5. Check Overlays & Scanners are NOT removed
if (!html.includes('Overlays (') && !html.includes('tvOverlayLabel')) {
  errors.push('Overlays dropdown missing in chart workspace!');
}
if (!html.includes('🧭 Scanners') && !html.includes('Scanners ▾')) {
  errors.push('Scanners dropdown missing in chart workspace!');
}

// 6. Check Table Turnover and VWAP Separation
if (!html.includes('.enhanced-table th.col-turnover') || !html.includes('.enhanced-table th.col-vwap')) {
  errors.push('Enhanced table turnover / vwap styles missing!');
}

// 7. Check NEPSELPHA Legend
if (!html.includes('NEPAL STOCK EXCHANGE') || !html.includes('nepsealpha.com')) {
  errors.push('NepseAlpha / Sasto Share watermark legend missing!');
}

// 8. Check Date Popover Ordering
if (!html.includes('b.localeCompare(a)')) {
  errors.push('Date popover descending sort missing!');
}

if (errors.length > 0) {
  console.error('FAILED with errors:', errors);
  process.exit(1);
} else {
  console.log('SUCCESS: All 8 TradingView & Fix criteria verified perfectly!');
}
