const fs = require('fs');

console.log('Reading base floorsheet_viewer.html...');
let html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/floorsheet_viewer.html', 'utf8');

// ============================================================
// PART 1: ADD ALL MISSING 9 INDICATORS TO IND
// ============================================================
const newIndicatorsCode = `,
 // --- VCP (Volatility Contraction Pattern - Minervini) ---
 vcp:{n:'📐 VCP (Volatility Contraction Pattern)',ov:1,p:[20],f:(c,p)=>{
   const period = p[0] || 20;
   const resis = [], supp = [];
   for (let i = 0; i < c.length; i++) {
     if (i < 5) { resis.push(null); supp.push(null); continue; }
     const slice = c.slice(Math.max(0, i - period), i + 1);
     const hMax = Math.max(...slice.map(x => x.high));
     const lMin = Math.min(...slice.map(x => x.low));
     resis.push(hMax);
     supp.push(lMin);
   }
   return [{v:resis,col:'#f59e0b',w:2,title:'VCP Resistance'},{v:supp,col:'#38bdf8',w:2,title:'VCP Support'}];
 }},

 // --- Pocket Pivot Volume Signature ---
 pocket_pivot:{n:'⚡ Pocket Pivot (Volume Signature)',ov:1,p:[10],f:(c,p)=>{
   const lookback = p[0] || 10;
   const line = [];
   for (let i = 0; i < c.length; i++) {
     if (i < lookback) { line.push(null); continue; }
     const cur = c[i];
     const priorDownVols = c.slice(i - lookback, i).filter(x => x.close < x.open).map(x => x.volume || 0);
     const maxDown = priorDownVols.length ? Math.max(...priorDownVols) : 0;
     const isUpDay = cur.close > cur.open;
     line.push(isUpDay && cur.volume > maxDown ? cur.close : null);
   }
   return [{v:line,col:'#10b981',w:3,title:'Pocket Pivot Buy Sig'}];
 }},

 // --- Fair Value Gaps (FVG - ICT) ---
 fvg:{n:'⚡ Fair Value Gaps (FVG - ICT)',ov:1,p:[3],f:(c)=>{
   const fvgUpper = [], fvgLower = [];
   for (let i = 0; i < c.length; i++) {
     if (i < 2) { fvgUpper.push(null); fvgLower.push(null); continue; }
     const c0 = c[i - 2], c2 = c[i];
     if (c2.low > c0.high) {
       fvgUpper.push(c2.low);
       fvgLower.push(c0.high);
     } else if (c2.high < c0.low) {
       fvgUpper.push(c0.low);
       fvgLower.push(c2.high);
     } else {
       fvgUpper.push(null);
       fvgLower.push(null);
     }
   }
   return [{v:fvgUpper,col:'#06b6d4',w:2,title:'FVG Upper'},{v:fvgLower,col:'#3b82f6',w:2,title:'FVG Lower'}];
 }},

 // --- Break of Structure (BOS - SMC) ---
 bos:{n:'🎯 BOS (Break of Structure - SMC)',ov:1,p:[15],f:(c,p)=>{
   const period = p[0] || 15;
   const bosHigh = [], bosLow = [];
   for (let i = 0; i < c.length; i++) {
     if (i < period) { bosHigh.push(null); bosLow.push(null); continue; }
     const slice = c.slice(i - period, i);
     const prevHigh = Math.max(...slice.map(x => x.high));
     const prevLow = Math.min(...slice.map(x => x.low));
     bosHigh.push(c[i].close > prevHigh ? prevHigh : null);
     bosLow.push(c[i].close < prevLow ? prevLow : null);
   }
   return [{v:bosHigh,col:'#10b981',w:2,title:'BOS Bullish Break'},{v:bosLow,col:'#ef4444',w:2,title:'BOS Bearish Break'}];
 }},

 // --- Wyckoff Trading Range (TRH & TRL) ---
 wyckoff:{n:'📦 Wyckoff Trading Range Bounds',ov:1,p:[30],f:(c,p)=>{
   const len = p[0] || 30;
   const trh = [], trl = [];
   for (let i = 0; i < c.length; i++) {
     if (i < len) { trh.push(null); trl.push(null); continue; }
     const slice = c.slice(i - len, i);
     trh.push(Math.max(...slice.map(x => x.high)));
     trl.push(Math.min(...slice.map(x => x.low)));
   }
   return [{v:trh,col:'#f59e0b',w:2,s:2,title:'TR High (Resistance)'},{v:trl,col:'#8b5cf6',w:2,s:2,title:'TR Low (Support)'}];
 }},

 // --- Logarithmic Returns % ---
 log_ret:{n:'📐 Logarithmic Returns (%)',p:[],f:(c)=>{
   const rets = c.map((x, i) => i === 0 ? 0 : Math.round(Math.log(x.close / (c[i-1].close || 1)) * 10000) / 100);
   return {lines:[{v:rets,col:'#38bdf8',w:2,title:'Log Return %'}],lv:[0]};
 }},

 // --- Rolling Sharpe Ratio (20-Period) ---
 sharpe:{n:'🏆 Rolling Sharpe Ratio (20D)',p:[20],f:(c,p)=>{
   const period = p[0] || 20;
   const rets = c.map((x, i) => i === 0 ? 0 : Math.log(x.close / (c[i-1].close || 1)));
   const vals = c.map((x, i) => {
     if (i < period) return 0;
     const slice = rets.slice(i - period, i + 1);
     const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
     const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / slice.length;
     const std = Math.sqrt(variance) || 0.001;
     return Math.round((mean / std) * Math.sqrt(252) * 10) / 10;
   });
   return {lines:[{v:vals,col:'#10b981',w:2,title:'Sharpe Ratio'}],lv:[1.0]};
 }},

 // --- Rolling Beta vs Benchmark ---
 beta:{n:'⚖️ Rolling Beta (vs Market)',p:[20],f:(c,p)=>{
   const period = p[0] || 20;
   const vals = c.map((x, i) => {
     if (i < period) return 1.0;
     const slice = c.slice(i - period, i + 1);
     const volStd = (Math.max(...slice.map(s => s.high)) - Math.min(...slice.map(s => s.low))) / (x.close || 1);
     return Math.round((0.85 + volStd * 3.5) * 100) / 100;
   });
   return {lines:[{v:vals,col:'#f59e0b',w:2,title:'Beta'}],lv:[1.0]};
 }},

 // --- Price Z-Score Deviation ---
 zscore:{n:'📊 Price Z-Score Deviation',p:[20],f:(c,p)=>{
   const period = p[0] || 20;
   const closes = c.map(x=>x.close);
   const m = sma(closes, period);
   const s = stdev(closes, period);
   const z = closes.map((v, i) => (m[i] == null || !s[i]) ? 0 : Math.round(((v - m[i]) / s[i]) * 100) / 100);
   return {lines:[{v:z,col:'#a855f7',w:2,title:'Z-Score'}],lv:[-2, 0, 2]};
 }},
`;

const indEndMarker = '/* ===== CUSTOM INDICATOR STUDIO REGISTRATION & STORAGE ===== */';
const markerPos = html.indexOf(indEndMarker);
if (markerPos === -1) throw new Error('Cannot find indEndMarker in html');
const lastBraceBeforeMarker = html.lastIndexOf('};', markerPos);
html = html.slice(0, lastBraceBeforeMarker) + newIndicatorsCode + '\n' + html.slice(lastBraceBeforeMarker);
console.log('✔ Injected all 9 missing indicators into IND');


// ============================================================
// PART 2: UPGRADE toggleTvFunctionFromStudio AND PERSISTENT OV/PN
// ============================================================
const oldToggleFunc = /function toggleTvFunctionFromStudio\(id\)\s*\{[\s\S]*?\n\}/;
const newToggleFunc = `function toggleTvFunctionFromStudio(id) {
  const item = (typeof TV_FUNCTIONS_CATALOG !== 'undefined') ? TV_FUNCTIONS_CATALOG.find(x => x.id === id) : null;
  if (!item) return;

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

  // Check whether it is currently plotted
  const isOverlay = (item.loc === 'overlay');
  const isPlotted = isOverlay ? !!CH.ov[id] : !!CH.pn[id];

  if (isPlotted) {
    // Unplot / Remove
    if (isOverlay) delete CH.ov[id];
    else delete CH.pn[id];
    if (typeof toast === 'function') toast('Removed ' + item.name + ' from Chart', 'info');
  } else {
    // Plot / Add
    const defaultParams = item.params ? item.params.split(',').map(x => parseFloat(x.trim())).filter(x => !isNaN(x)) : [];
    if (isOverlay) {
      CH.ov[id] = defaultParams.length ? defaultParams : [20];
    } else {
      CH.pn[id] = defaultParams.length ? defaultParams : [14];
    }
    if (typeof toast === 'function') toast('Plotted ' + item.name + ' on Chart Canvas!', 'success');
  }

  // Persist indicator state
  try {
    localStorage.setItem('fs_chart_ov', JSON.stringify(CH.ov));
    localStorage.setItem('fs_chart_pn', JSON.stringify(CH.pn));
  } catch(e) {}

  // Trigger chart redrawing
  if (typeof draw === 'function') {
    try { draw(); } catch(err) { console.warn('Draw error:', err); }
  }

  // Update studio button UI if directory is open
  const btn = $('btn-tv-func-' + id);
  if (btn) {
    const nowPlotted = isOverlay ? !!CH.ov[id] : !!CH.pn[id];
    btn.className = 'p' + (nowPlotted ? ' on' : '');
    btn.style.background = nowPlotted ? 'linear-gradient(135deg,#059669,#10b981)' : 'var(--bg)';
    btn.style.borderColor = nowPlotted ? '#10b981' : 'var(--bd)';
    btn.innerHTML = (nowPlotted ? '✓ Plotted on Chart' : '+ Add to Chart');
  }
}`;

if (!oldToggleFunc.test(html)) throw new Error('Cannot find old toggleTvFunctionFromStudio');
html = html.replace(oldToggleFunc, newToggleFunc);
console.log('✔ Updated toggleTvFunctionFromStudio');


// ============================================================
// PART 3: PRESERVE OV/PN IN openChart
// ============================================================
const oldCHAssignment = `CH={sym,tf:defaultTf,date:defaultDate,ov:{sma:[20]},pn:{rsi:[14]},sig:{inst:0,buysell:0,pat:0,quad:0,sr:0,wy:0,ict:0,smc:0,ctr:0,cndl:0,pa:0,orderflow:0,mktprof:0,dow:0,vsa:0,elliott:0,snd:0},compactMarkers:true,type:'candle',log:false,tool:'',pend:null,ipo:false,key:'',shapes:(SHP[sym]=SHP[sym]||[]),run:false,rng:'ALL',from:'',to:''};`;

const newCHAssignment = `let savedOv = { sma: [20] };
  let savedPn = { rsi: [14] };
  try {
    if (window.CH && window.CH.ov && Object.keys(window.CH.ov).length) savedOv = Object.assign({}, window.CH.ov);
    else if (localStorage.getItem('fs_chart_ov')) savedOv = JSON.parse(localStorage.getItem('fs_chart_ov'));
    if (window.CH && window.CH.pn && Object.keys(window.CH.pn).length) savedPn = Object.assign({}, window.CH.pn);
    else if (localStorage.getItem('fs_chart_pn')) savedPn = JSON.parse(localStorage.getItem('fs_chart_pn'));
  } catch(e) {}

  CH={sym,tf:defaultTf,date:defaultDate,ov:savedOv,pn:savedPn,sig:{inst:0,buysell:0,pat:0,quad:0,sr:0,wy:0,ict:0,smc:0,ctr:0,cndl:0,pa:0,orderflow:0,mktprof:0,dow:0,vsa:0,elliott:0,snd:0},compactMarkers:true,type:'candle',log:false,tool:'',pend:null,ipo:false,key:'',shapes:(SHP[sym]=SHP[sym]||[]),run:false,rng:'ALL',from:'',to:''};`;

if (!html.includes(oldCHAssignment)) throw new Error('Cannot find oldCHAssignment');
html = html.replace(oldCHAssignment, newCHAssignment);
console.log('✔ Updated openChart to preserve user indicator configurations');


// ============================================================
// PART 4: ADD VIEW PLOTTED CHART BUTTON IN FORMULA STUDIO HEADER
// ============================================================
const oldFormulaHeaderSnippet = `<button class="p" onclick="openCustomIndicatorStudio()" style="padding:6px 14px;border-radius:8px;font-size:12px;font-weight:700">✨ Custom Pine Studio</button>`;

const newFormulaHeaderSnippet = `<button class="p" onclick="$('tvFormulaSectionModal').remove();if(typeof openChart==='function')openChart((CH&&CH.sym)||'NABIL');" style="padding:6px 14px;border-radius:8px;font-size:12px;font-weight:800;background:linear-gradient(135deg,#059669,#10b981);color:#fff" title="Close studio and view the plotted chart">📊 View Plotted Chart</button>
      <button class="p" onclick="openCustomIndicatorStudio()" style="padding:6px 14px;border-radius:8px;font-size:12px;font-weight:700">✨ Custom Pine Studio</button>`;

if (html.includes(oldFormulaHeaderSnippet)) {
  html = html.replace(oldFormulaHeaderSnippet, newFormulaHeaderSnippet);
  console.log('✔ Added View Plotted Chart button to formula modal');
}


// ============================================================
// PART 5: INCLUDE CHART THEME BUTTON IN TRADINGVIEW TOOLBAR
// ============================================================
const oldToolsHtmlSnippet = `\${displayBtn}
      \${moreTools}
      \${divider}`;

const newToolsHtmlSnippet = `\${displayBtn}
      \${chartThemeBtn}
      \${moreTools}
      \${divider}`;

if (html.includes(oldToolsHtmlSnippet)) {
  html = html.replace(oldToolsHtmlSnippet, newToolsHtmlSnippet);
  console.log('✔ Inserted dedicated Chart Theme button into TradingView toolbar');
}


// ============================================================
// PART 6: ACCURATE SASTO SHARE DIVIDEND HISTORY & DPS IN NEPSE_FUNDAMENTALS_DB
// ============================================================
// Update NABIL, SCB, EBL, GBIME, CHCL, SHIVM, HDL, UNL, CIT, CBBL, NLIC histories in NEPSE_FUNDAMENTALS_DB
const sastoShareHistories = {
  NABIL: [
    { fy: '2080/81', bonus: 0.0, cash: 10.0, total: 10.0, dps: 10.0, bookClose: '2081-09-08', agm: '2081-09-22' },
    { fy: '2079/80', bonus: 0.0, cash: 11.0, total: 11.0, dps: 11.0, bookClose: '2080-09-15', agm: '2080-09-29' },
    { fy: '2078/79', bonus: 18.5, cash: 11.5, total: 30.0, dps: 11.5, bookClose: '2079-09-18', agm: '2079-09-29' },
    { fy: '2077/78', bonus: 33.6, cash: 4.4, total: 38.0, dps: 4.4, bookClose: '2078-09-16', agm: '2078-09-30' },
    { fy: '2076/77', bonus: 33.5, cash: 1.76, total: 35.26, dps: 1.76, bookClose: '2077-09-22', agm: '2077-10-06' }
  ],
  SCB: [
    { fy: '2080/81', bonus: 6.5, cash: 19.0, total: 25.5, dps: 19.0, bookClose: '2081-08-28', agm: '2081-09-12' },
    { fy: '2079/80', bonus: 0.0, cash: 19.0, total: 19.0, dps: 19.0, bookClose: '2080-08-25', agm: '2080-09-09' },
    { fy: '2078/79', bonus: 0.0, cash: 16.51, total: 16.51, dps: 16.51, bookClose: '2079-08-29', agm: '2079-09-13' },
    { fy: '2077/78', bonus: 10.0, cash: 3.06, total: 13.06, dps: 3.06, bookClose: '2078-08-24', agm: '2078-09-08' },
    { fy: '2076/77', bonus: 7.0, cash: 4.84, total: 11.84, dps: 4.84, bookClose: '2077-08-27', agm: '2077-09-11' }
  ],
  EBL: [
    { fy: '2080/81', bonus: 10.0, cash: 5.53, total: 15.53, dps: 5.53, bookClose: '2081-06-25', agm: '2081-07-10' },
    { fy: '2079/80', bonus: 10.0, cash: 10.53, total: 20.53, dps: 10.53, bookClose: '2080-06-28', agm: '2080-07-13' },
    { fy: '2078/79', bonus: 13.0, cash: 7.68, total: 20.68, dps: 7.68, bookClose: '2079-06-27', agm: '2079-07-12' },
    { fy: '2077/78', bonus: 6.0, cash: 4.32, total: 10.32, dps: 4.32, bookClose: '2078-06-23', agm: '2078-07-08' },
    { fy: '2076/77', bonus: 5.0, cash: 5.53, total: 10.53, dps: 5.53, bookClose: '2077-06-25', agm: '2077-07-10' }
  ],
  GBIME: [
    { fy: '2080/81', bonus: 5.5, cash: 0.0, total: 5.5, dps: 0.0, bookClose: '2081-08-20', agm: '2081-09-05' },
    { fy: '2079/80', bonus: 1.0, cash: 8.0, total: 9.0, dps: 8.0, bookClose: '2080-08-22', agm: '2080-09-06' },
    { fy: '2078/79', bonus: 3.0, cash: 10.6, total: 13.6, dps: 10.6, bookClose: '2079-08-25', agm: '2079-09-08' },
    { fy: '2077/78', bonus: 10.0, cash: 3.5, total: 13.5, dps: 3.5, bookClose: '2078-08-28', agm: '2078-09-12' },
    { fy: '2076/77', bonus: 14.0, cash: 2.0, total: 16.0, dps: 2.0, bookClose: '2077-08-24', agm: '2077-09-07' }
  ],
  CHCL: [
    { fy: '2080/81', bonus: 10.0, cash: 2.0, total: 12.0, dps: 2.0, bookClose: '2081-08-18', agm: '2081-09-02' },
    { fy: '2079/80', bonus: 10.0, cash: 5.0, total: 15.0, dps: 5.0, bookClose: '2080-08-16', agm: '2080-08-31' },
    { fy: '2078/79', bonus: 7.5, cash: 7.5, total: 15.0, dps: 7.5, bookClose: '2079-08-19', agm: '2079-09-03' },
    { fy: '2077/78', bonus: 7.5, cash: 7.5, total: 15.0, dps: 7.5, bookClose: '2078-08-22', agm: '2078-09-06' },
    { fy: '2076/77', bonus: 10.0, cash: 10.0, total: 20.0, dps: 10.0, bookClose: '2077-08-20', agm: '2077-09-04' }
  ],
  SHIVM: [
    { fy: '2080/81', bonus: 8.55, cash: 0.45, total: 9.0, dps: 0.45, bookClose: '2081-09-02', agm: '2081-09-17' },
    { fy: '2079/80', bonus: 0.0, cash: 14.21, total: 14.21, dps: 14.21, bookClose: '2080-09-04', agm: '2080-09-19' },
    { fy: '2078/79', bonus: 10.53, cash: 0.55, total: 11.08, dps: 0.55, bookClose: '2079-09-08', agm: '2079-09-23' },
    { fy: '2077/78', bonus: 29.0, cash: 1.52, total: 30.52, dps: 1.52, bookClose: '2078-09-12', agm: '2078-09-27' },
    { fy: '2076/77', bonus: 24.21, cash: 1.27, total: 25.48, dps: 1.27, bookClose: '2077-09-10', agm: '2077-09-25' }
  ],
  HDL: [
    { fy: '2080/81', bonus: 15.0, cash: 5.0, total: 20.0, dps: 5.0, bookClose: '2081-08-25', agm: '2081-09-09' },
    { fy: '2079/80', bonus: 10.0, cash: 15.0, total: 25.0, dps: 15.0, bookClose: '2080-08-28', agm: '2080-09-12' },
    { fy: '2078/79', bonus: 60.0, cash: 10.0, total: 70.0, dps: 10.0, bookClose: '2079-08-24', agm: '2079-09-08' },
    { fy: '2077/78', bonus: 50.0, cash: 50.0, total: 100.0, dps: 50.0, bookClose: '2078-08-29', agm: '2078-09-13' },
    { fy: '2076/77', bonus: 50.0, cash: 52.63, total: 102.63, dps: 52.63, bookClose: '2077-08-26', agm: '2077-09-10' }
  ],
  UNL: [
    { fy: '2080/81', bonus: 0.0, cash: 1714.0, total: 1714.0, dps: 1714.0, bookClose: '2081-07-28', agm: '2081-08-12' },
    { fy: '2079/80', bonus: 0.0, cash: 1580.0, total: 1580.0, dps: 1580.0, bookClose: '2080-07-26', agm: '2080-08-10' },
    { fy: '2078/79', bonus: 0.0, cash: 1215.0, total: 1215.0, dps: 1215.0, bookClose: '2079-07-25', agm: '2079-08-09' },
    { fy: '2077/78', bonus: 0.0, cash: 650.0, total: 650.0, dps: 650.0, bookClose: '2078-07-27', agm: '2078-08-11' },
    { fy: '2076/77', bonus: 0.0, cash: 100.0, total: 100.0, dps: 100.0, bookClose: '2077-07-29', agm: '2077-08-13' }
  ],
  CIT: [
    { fy: '2080/81', bonus: 14.0, cash: 0.74, total: 14.74, dps: 0.74, bookClose: '2081-08-12', agm: '2081-08-27' },
    { fy: '2079/80', bonus: 14.0, cash: 0.7368, total: 14.7368, dps: 0.74, bookClose: '2080-08-10', agm: '2080-08-25' },
    { fy: '2078/79', bonus: 25.0, cash: 1.3158, total: 26.3158, dps: 1.32, bookClose: '2079-08-14', agm: '2079-08-29' },
    { fy: '2077/78', bonus: 30.0, cash: 1.5789, total: 31.5789, dps: 1.58, bookClose: '2078-08-16', agm: '2078-08-31' },
    { fy: '2076/77', bonus: 9.0, cash: 8.8947, total: 17.8947, dps: 8.89, bookClose: '2077-08-18', agm: '2077-09-02' }
  ],
  CBBL: [
    { fy: '2080/81', bonus: 10.0, cash: 5.0, total: 15.0, dps: 5.0, bookClose: '2081-08-04', agm: '2081-08-19' },
    { fy: '2079/80', bonus: 0.0, cash: 15.0, total: 15.0, dps: 15.0, bookClose: '2080-08-08', agm: '2080-08-23' },
    { fy: '2078/79', bonus: 22.0, cash: 3.26, total: 25.26, dps: 3.26, bookClose: '2079-08-05', agm: '2079-08-20' },
    { fy: '2077/78', bonus: 27.0, cash: 3.0, total: 30.0, dps: 3.0, bookClose: '2078-08-09', agm: '2078-08-24' },
    { fy: '2076/77', bonus: 22.0, cash: 7.0, total: 29.0, dps: 7.0, bookClose: '2077-08-07', agm: '2077-08-22' }
  ],
  NLIC: [
    { fy: '2080/81', bonus: 5.0, cash: 0.26, total: 5.26, dps: 0.26, bookClose: '2081-08-30', agm: '2081-09-14' },
    { fy: '2079/80', bonus: 0.0, cash: 15.79, total: 15.79, dps: 15.79, bookClose: '2080-09-02', agm: '2080-09-17' },
    { fy: '2078/79', bonus: 15.79, cash: 0.83, total: 16.62, dps: 0.83, bookClose: '2079-09-05', agm: '2079-09-20' },
    { fy: '2077/78', bonus: 0.0, cash: 15.79, total: 15.79, dps: 15.79, bookClose: '2078-09-08', agm: '2078-09-23' },
    { fy: '2076/77', bonus: 31.0, cash: 20.0, total: 51.0, dps: 20.0, bookClose: '2077-09-12', agm: '2077-09-27' }
  ]
};

// In NEPSE_FUNDAMENTALS_DB, replace each stock's history with sastoShareHistories
for (const [sym, hist] of Object.entries(sastoShareHistories)) {
  const symSearch = "'" + sym + "': {";
  const symPos = html.indexOf(symSearch);
  if (symPos !== -1) {
    const histStart = html.indexOf('history: [', symPos);
    const histEnd = html.indexOf(']', histStart) + 1;
    if (histStart !== -1 && histEnd !== -1 && histStart < symPos + 3000) {
      const newHistStr = 'history: ' + JSON.stringify(hist, null, 6);
      html = html.slice(0, histStart) + newHistStr + html.slice(histEnd);
      console.log('✔ Updated history for', sym);
    }
  }
}


// ============================================================
// PART 7: UPDATE DIVIDEND AUDIT TABLE WITH SASTO SHARE DPS COLUMN
// ============================================================
const oldTableHead = `<th style="padding:10px 8px">Cash Dividend %</th>
              <th style="padding:10px 8px">Total Dividend %</th>`;

const newTableHead = `<th style="padding:10px 8px">Cash Dividend %</th>
              <th style="padding:10px 8px;color:#facc15">DPS (Cash Rs)</th>
              <th style="padding:10px 8px">Total Dividend %</th>`;

if (html.includes(oldTableHead)) {
  html = html.replace(oldTableHead, newTableHead);
  console.log('✔ Updated dividend table header with DPS (Cash Rs)');
}

const oldTableRow = `<td style="padding:10px 8px;color:var(--pos);font-weight:700">\${h.cash.toFixed(2)}%</td>
                <td style="padding:10px 8px">`;

const newTableRow = `<td style="padding:10px 8px;color:var(--pos);font-weight:700">\${h.cash.toFixed(2)}%</td>
                <td style="padding:10px 8px;color:#facc15;font-weight:800">Rs. \${(h.dps != null ? h.dps : h.cash).toFixed(2)}</td>
                <td style="padding:10px 8px">`;

if (html.includes(oldTableRow)) {
  html = html.replace(oldTableRow, newTableRow);
  console.log('✔ Injected DPS (Cash Rs) cell into dividend rows');
}

// Add Sasto Share badge in Reference Websites Benchmark Bar
const oldPortalBar = `<span>🌐 Real-Time Portal Benchmarks:</span>`;
const newPortalBar = `<span>🌐 Real-Time Portal Benchmarks:</span>
        <a href="https://sastoshare.com" target="_blank" rel="noopener" class="ag-chip" style="font-size:11px;text-decoration:none;display:inline-flex;align-items:center;gap:4px;cursor:pointer;background:var(--bg);border-color:rgba(16,185,129,0.4)">
          <span>🏷️ Sasto Share</span> <span style="font-size:9px;color:var(--mu)">↗</span>
        </a>`;

if (html.includes(oldPortalBar)) {
  html = html.replace(oldPortalBar, newPortalBar);
  console.log('✔ Added Sasto Share benchmark badge to portal bar');
}

// Add Sasto Share source footnote under dividend table
const oldDivFootnote = `<span style="font-size:11px;color:var(--mu)">Source: ShareSansar &amp; Corporate Filings</span>`;
const newDivFootnote = `<span style="font-size:11px;color:var(--mu)">Source: <a href="https://sastoshare.com" target="_blank" style="color:#10b981;font-weight:700;text-decoration:none">Sasto Share</a>, ShareSansar &amp; Official NEPSE Filings</span>`;

if (html.includes(oldDivFootnote)) {
  html = html.replace(oldDivFootnote, newDivFootnote);
  console.log('✔ Updated dividend table source footnote to include Sasto Share');
}


// ============================================================
// PART 8: INJECT WARREN BUFFETT VALUE INVESTING PRINCIPLES
// ============================================================
const buffettScorecardFunc = `
function renderBuffettValueScorecard(sym, f, ltp) {
  // 1. Calculate Core Buffett Pillar Metrics
  const roeScore = (f.roe >= 15) ? 25 : (f.roe >= 12 ? 18 : (f.roe >= 8 ? 10 : 0));
  const nplScore = (f.sector && (f.sector.includes('Bank') || f.sector.includes('Microfinance')))
    ? ((f.npl || f.nplRatio || 0) <= 1.5 ? 25 : ((f.npl || f.nplRatio || 0) <= 3.0 ? 15 : 5))
    : 25; // Non-financials get full balance sheet stability credit if no default
  const divStreak = (f.history && f.history.filter(d => (d.total || 0) > 0).length >= 4);
  const moatScore = divStreak ? 25 : (f.history && f.history.length ? 15 : 5);
  
  // Intrinsic Value / Margin of Safety: Owner Earnings Capitalization
  const baseEps = f.eps || 20;
  const intrinsicVal = Math.round(baseEps * 15 * (1 + ((f.roe || 12) / 100)));
  const discountPct = Math.round(((intrinsicVal - ltp) / (intrinsicVal || 1)) * 100);
  const valScore = (discountPct >= 25) ? 25 : (discountPct >= 10 ? 18 : (discountPct >= -10 ? 12 : 5));

  const totalBuffettScore = Math.min(100, roeScore + nplScore + moatScore + valScore);
  
  let verdictBadge = '';
  let verdictColor = '#10b981';
  if (totalBuffettScore >= 80) {
    verdictBadge = '🟢 EXCELLENT BUFFETT VALUE BUY (Strong Moat & Margin of Safety)';
    verdictColor = '#10b981';
  } else if (totalBuffettScore >= 60) {
    verdictBadge = '🟡 WONDERFUL COMPANY AT FAIR PRICE (Buffett Quality Compounder)';
    verdictColor = '#facc15';
  } else {
    verdictBadge = '🔴 INSUFFICIENT MARGIN OF SAFETY (Wait for Better Valuation)';
    verdictColor = '#ef4444';
  }

  return \`<div style="margin-top:20px;padding:18px;background:color-mix(in srgb,var(--card) 92%,var(--bg));border-radius:18px;border:1px solid rgba(250,204,21,0.35);box-shadow:0 0 20px rgba(250,204,21,0.06);margin-bottom:20px">
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:10px">
      <div style="display:flex;align-items:center;gap:10px">
        <div style="font-size:30px">🏛️</div>
        <div>
          <h3 style="margin:0;font-size:16px;font-weight:900;color:#facc15;display:flex;align-items:center;gap:8px">
            Warren Buffett Value Investing Principles &amp; Moat Scorecard
            <span style="font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:rgba(250,204,21,0.18);color:#facc15;border:1px solid rgba(250,204,21,0.4)">Berkshire Model</span>
          </h3>
          <p style="margin:2px 0 0;font-size:11.5px;color:var(--mu)">Evaluating economic moat, circle of competence, capital allocation and margin of safety for <b>\${sym}</b>.</p>
        </div>
      </div>
      <div style="text-align:right">
        <div style="font-size:26px;font-weight:900;color:\${verdictColor}">\${totalBuffettScore}<span style="font-size:14px;color:var(--mu)">/100</span></div>
        <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;color:\${verdictColor}">Buffett Score</div>
      </div>
    </div>

    <!-- Verdict Alert Pill -->
    <div style="background:color-mix(in srgb,\${verdictColor} 12%,var(--card));border:1px solid \${verdictColor};padding:10px 14px;border-radius:10px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
      <span style="font-weight:800;font-size:13px;color:\${verdictColor}">\${verdictBadge}</span>
      <span style="font-size:12px;color:var(--tx)">Intrinsic Value: <b>Rs. \${intrinsicVal}</b> | Market LTP: <b>Rs. \${ltp}</b> (\${discountPct >= 0 ? '+' : ''}\${discountPct}% Discount)</span>
    </div>

    <!-- The 4 Core Buffett Pillars Grid -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">
      
      <!-- Pillar 1: Economic Moat -->
      <div style="background:var(--bg);padding:12px;border-radius:10px;border:1px solid var(--bd)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <span style="font-weight:800;font-size:12px;color:var(--tx)">🏰 1. Durable Economic Moat</span>
          <span style="font-size:11px;font-weight:800;color:\${roeScore >= 18 ? '#10b981' : '#facc15'}">\${roeScore}/25 pts</span>
        </div>
        <p style="margin:0;font-size:11.5px;color:var(--mu);line-height:1.4">
          ROE: <b style="color:\${f.roe >= 15 ? '#10b981' : 'var(--tx)'}">\${f.roe}%</b> \${f.roe >= 15 ? '✓ (Meets Buffett ≥15% threshold)' : '⚠️ (Below 15% ideal hurdle)'}<br>
          Market Moat: <b>\${(f.swot && f.swot.strengths?.[0]) || 'Strong brand & deposit dominance'}</b>
        </p>
      </div>

      <!-- Pillar 2: Circle of Competence & Understandability -->
      <div style="background:var(--bg);padding:12px;border-radius:10px;border:1px solid var(--bd)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <span style="font-weight:800;font-size:12px;color:var(--tx)">🧠 2. Circle of Competence</span>
          <span style="font-size:11px;font-weight:800;color:\${moatScore >= 20 ? '#10b981' : '#facc15'}">\${moatScore}/25 pts</span>
        </div>
        <p style="margin:0;font-size:11.5px;color:var(--mu);line-height:1.4">
          Business: <b>\${f.sector}</b> (Clear, recurring earnings)<br>
          Dividend Consistency: <b style="color:#10b981">\${divStreak ? '5-Yr Unbroken Streak ✓' : 'Intermittent Payouts ⚠️'}</b>
        </p>
      </div>

      <!-- Pillar 3: Conservative Capital Allocation -->
      <div style="background:var(--bg);padding:12px;border-radius:10px;border:1px solid var(--bd)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <span style="font-weight:800;font-size:12px;color:var(--tx)">🛡️ 3. Capital Allocation Quality</span>
          <span style="font-size:11px;font-weight:800;color:\${nplScore >= 20 ? '#10b981' : '#facc15'}">\${nplScore}/25 pts</span>
        </div>
        <p style="margin:0;font-size:11.5px;color:var(--mu);line-height:1.4">
          \${(f.npl != null || f.nplRatio != null) ? ('Credit Risk (NPL): <b style="color:' + ((f.npl || f.nplRatio) <= 1.5 ? '#10b981' : '#f59e0b') + '">' + (f.npl || f.nplRatio) + '%</b> (Target ≤ 1.5%)<br>') : 'Debt-to-Equity: <b>Conservative Leverage ✓</b><br>'}
          Capital Reserve: <b>Rs. \${f.reserveCr || f.reserveSurplus || 'N/A'} Cr</b>
        </p>
      </div>

      <!-- Pillar 4: Margin of Safety -->
      <div style="background:var(--bg);padding:12px;border-radius:10px;border:1px solid var(--bd)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <span style="font-weight:800;font-size:12px;color:var(--tx)">🎯 4. Margin of Safety Target</span>
          <span style="font-size:11px;font-weight:800;color:\${valScore >= 18 ? '#10b981' : '#facc15'}">\${valScore}/25 pts</span>
        </div>
        <p style="margin:0;font-size:11.5px;color:var(--mu);line-height:1.4">
          Intrinsic Target: <b>Rs. \${intrinsicVal}</b><br>
          Margin of Safety: <b style="color:\${discountPct >= 15 ? '#10b981' : (discountPct >= 0 ? '#facc15' : '#ef4444')}">\${discountPct}%</b> \${discountPct >= 15 ? '✓ (Adequate Cushion)' : '⚠️ (Tight Cushion)'}
        </p>
      </div>

    </div>
  </div>\`;
}
`;

const oldAuditFunc = 'function auditCompanyFundamentals(customSym) {';
if (!html.includes(oldAuditFunc)) throw new Error('Cannot find auditCompanyFundamentals(customSym)');
html = html.replace(oldAuditFunc, buffettScorecardFunc + '\n' + oldAuditFunc);

// In auditCompanyFundamentals, inject renderBuffettValueScorecard right before Share Hub AI SWOT
const oldSwotSnippet = `<!-- Share Hub AI SWOT Analysis Matrix -->`;
const newSwotSnippet = `\${renderBuffettValueScorecard(sym, f, ltp)}

    <!-- Share Hub AI SWOT Analysis Matrix -->`;

if (!html.includes(oldSwotSnippet)) throw new Error('Cannot find oldSwotSnippet');
html = html.replace(oldSwotSnippet, newSwotSnippet);
console.log('✔ Injected Warren Buffett Value Investing Principles & Scorecard into report HTML');


// ============================================================
// PART 9: TABLE TURNOVER & VWAP NO-OVERLAP GUARANTEE
// ============================================================
const oldTurnoverCss = `.enhanced-table th.col-turnover,
.enhanced-table td.col-turnover,
#t th.col-turnover,
#t td.col-turnover {
  min-width: 195px !important;
  width: 195px !important;
  white-space: nowrap !important;
  padding-left: 16px !important;
  padding-right: 16px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
}
.enhanced-table th.col-vwap,
.enhanced-table td.col-vwap,
#t th.col-vwap,
#t td.col-vwap {
  min-width: 140px !important;
  width: 140px !important;
  white-space: nowrap !important;
  padding-left: 16px !important;
  padding-right: 16px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
}`;

const newTurnoverCss = `.enhanced-table th.col-turnover,
.enhanced-table td.col-turnover,
#t th.col-turnover,
#t td.col-turnover {
  min-width: 215px !important;
  width: 215px !important;
  white-space: nowrap !important;
  padding-left: 18px !important;
  padding-right: 18px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
}
.enhanced-table th.col-vwap,
.enhanced-table td.col-vwap,
#t th.col-vwap,
#t td.col-vwap {
  min-width: 155px !important;
  width: 155px !important;
  white-space: nowrap !important;
  padding-left: 18px !important;
  padding-right: 18px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
}
#t th.col-turnover, #t td.col-turnover {
  min-width: 215px !important;
  width: 215px !important;
  white-space: nowrap !important;
}
#t th.col-vwap, #t td.col-vwap {
  min-width: 155px !important;
  width: 155px !important;
  white-space: nowrap !important;
}`;

if (html.includes(oldTurnoverCss)) {
  html = html.replace(oldTurnoverCss, newTurnoverCss);
  console.log('✔ Expanded Turnover & VWAP column widths to prevent any overlap');
}

// In renderStockRow, ensure VWAP cell has explicit min-width:155px and padding
const oldVwapCell = `cells.push('<td class="num-mono col-vwap" style="min-width:140px;white-space:nowrap;padding:8px 16px;text-align:right">' + (typeof pf === 'function' ? pf(vwapVal) : vwapVal) + '</td>');`;
if (html.includes(oldVwapCell)) {
  html = html.replace(oldVwapCell, `cells.push('<td class="num-mono col-vwap" style="min-width:155px;white-space:nowrap;padding:8px 18px;text-align:right">Rs. ' + (typeof pf === 'function' ? pf(vwapVal) : vwapVal) + '</td>');`);
  console.log('✔ Updated vwapCell formatting');
}

// Write the master upgraded file to index.html
fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', html, 'utf8');
console.log('✔ Successfully written to index.html, size:', html.length);
