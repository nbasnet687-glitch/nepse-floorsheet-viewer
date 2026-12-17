const fs = require('fs');

const path = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(path, 'utf8');

console.log('Original size:', html.length);

// ============================================================
// 1. ADD CSS FOR 8 NEW THEMES
// ============================================================
const newThemesCss = `
/* ============================================================
   🌟 NEW TRADING & FINANCIAL THEMES
============================================================ */
:root[data-theme=tradingview] {
  --bg: #131722;
  --card: rgba(30, 34, 45, 0.88);
  --surface-1: #1e222d;
  --surface-2: #2a2e39;
  --tx: #d1d4dc;
  --mu: #787b86;
  --bd: #2a2e39;
  --ac: #2962ff;
  --ac2: #089981;
  --onac: #ffffff;
  --sh: 0 12px 36px rgba(0,0,0,0.65);
  --b1: #2962ff;
  --b2: #089981;
  --bu: rgba(8, 153, 129, 0.18);
  --but: #089981;
  --be: rgba(242, 54, 69, 0.18);
  --bet: #f23645;
  --bek: transparent;
  --pos: #089981;
  --neg: #f23645;
  --t-bg: #131722;
  --t-surface: #1e222d;
  --t-border: #2a2e39;
  --t-text: #d1d4dc;
  --t-header: #1e222d;
  --t-hover: #242835;
  --t-shadow: rgba(0, 0, 0, 0.5);
  color-scheme: dark;
}

:root[data-theme=bloomberg] {
  --bg: #000000;
  --card: rgba(16, 16, 16, 0.94);
  --surface-1: #0d0d0d;
  --surface-2: #1a1a1a;
  --tx: #ff9900;
  --mu: #b36b00;
  --bd: rgba(255, 153, 0, 0.25);
  --ac: #ff9900;
  --ac2: #00ff66;
  --onac: #000000;
  --sh: 0 12px 40px rgba(0,0,0,0.8), 0 0 15px rgba(255, 153, 0, 0.15);
  --b1: #ff9900;
  --b2: #00ff66;
  --bu: rgba(0, 255, 102, 0.16);
  --but: #00ff66;
  --be: rgba(255, 51, 51, 0.16);
  --bet: #ff3333;
  --bek: transparent;
  --pos: #00ff66;
  --neg: #ff3333;
  --t-bg: #000000;
  --t-surface: #0a0a0a;
  --t-border: #332200;
  --t-text: #ff9900;
  --t-header: #121212;
  --t-hover: #1f1400;
  --t-shadow: rgba(0, 0, 0, 0.7);
  color-scheme: dark;
}

:root[data-theme=cyberpunk] {
  --bg: #0c0721;
  --card: rgba(26, 14, 58, 0.85);
  --surface-1: #160a36;
  --surface-2: #241254;
  --tx: #fce7f3;
  --mu: #c084fc;
  --bd: rgba(244, 63, 94, 0.28);
  --ac: #f43f5e;
  --ac2: #06b6d4;
  --onac: #ffffff;
  --sh: 0 14px 44px rgba(12, 7, 33, 0.85), 0 0 20px rgba(244, 63, 94, 0.18);
  --b1: #f43f5e;
  --b2: #06b6d4;
  --bu: rgba(0, 245, 255, 0.2);
  --but: #00f5ff;
  --be: rgba(255, 0, 127, 0.2);
  --bet: #ff007f;
  --bek: transparent;
  --pos: #00f5ff;
  --neg: #ff007f;
  --t-bg: #0c0721;
  --t-surface: #160a36;
  --t-border: rgba(244, 63, 94, 0.3);
  --t-text: #fce7f3;
  --t-header: #1e0d4a;
  --t-hover: #291266;
  --t-shadow: rgba(0, 0, 0, 0.6);
  color-scheme: dark;
}

:root[data-theme=dracula] {
  --bg: #1e1f29;
  --card: rgba(40, 42, 54, 0.88);
  --surface-1: #282a36;
  --surface-2: #343746;
  --tx: #f8f8f2;
  --mu: #8be9fd;
  --bd: rgba(189, 147, 249, 0.24);
  --ac: #bd93f9;
  --ac2: #ff79c6;
  --onac: #282a36;
  --sh: 0 12px 36px rgba(0,0,0,0.6);
  --b1: #bd93f9;
  --b2: #50fa7b;
  --bu: rgba(80, 250, 123, 0.18);
  --but: #50fa7b;
  --be: rgba(255, 85, 85, 0.18);
  --bet: #ff5555;
  --bek: transparent;
  --pos: #50fa7b;
  --neg: #ff5555;
  --t-bg: #1e1f29;
  --t-surface: #282a36;
  --t-border: #44475a;
  --t-text: #f8f8f2;
  --t-header: #282a36;
  --t-hover: #383a59;
  --t-shadow: rgba(0, 0, 0, 0.5);
  color-scheme: dark;
}

:root[data-theme=nord] {
  --bg: #242933;
  --card: rgba(46, 52, 64, 0.88);
  --surface-1: #2e3440;
  --surface-2: #3b4252;
  --tx: #eceff4;
  --mu: #909bb0;
  --bd: rgba(136, 192, 208, 0.25);
  --ac: #88c0d0;
  --ac2: #81a1c1;
  --onac: #2e3440;
  --sh: 0 12px 36px rgba(0,0,0,0.55);
  --b1: #88c0d0;
  --b2: #a3be8c;
  --bu: rgba(163, 190, 140, 0.2);
  --but: #a3be8c;
  --be: rgba(191, 97, 106, 0.2);
  --bet: #bf616a;
  --bek: transparent;
  --pos: #a3be8c;
  --neg: #bf616a;
  --t-bg: #242933;
  --t-surface: #2e3440;
  --t-border: #434c5e;
  --t-text: #eceff4;
  --t-header: #2e3440;
  --t-hover: #3b4252;
  --t-shadow: rgba(0, 0, 0, 0.45);
  color-scheme: dark;
}

:root[data-theme=matrix] {
  --bg: #020902;
  --card: rgba(5, 26, 8, 0.88);
  --surface-1: #051a08;
  --surface-2: #0a2e10;
  --tx: #00ff41;
  --mu: #22c55e;
  --bd: rgba(0, 255, 65, 0.25);
  --ac: #00ff41;
  --ac2: #22d3ee;
  --onac: #000000;
  --sh: 0 14px 40px rgba(0,0,0,0.8), 0 0 16px rgba(0, 255, 65, 0.15);
  --b1: #00ff41;
  --b2: #22c55e;
  --bu: rgba(0, 255, 65, 0.18);
  --but: #00ff41;
  --be: rgba(255, 59, 48, 0.18);
  --bet: #ff3b30;
  --bek: transparent;
  --pos: #00ff41;
  --neg: #ff3b30;
  --t-bg: #020902;
  --t-surface: #051a08;
  --t-border: rgba(0, 255, 65, 0.25);
  --t-text: #00ff41;
  --t-header: #08220c;
  --t-hover: #0f3d17;
  --t-shadow: rgba(0, 0, 0, 0.65);
  color-scheme: dark;
}

:root[data-theme=solarized] {
  --bg: #00212b;
  --card: rgba(7, 54, 66, 0.88);
  --surface-1: #073642;
  --surface-2: #0d4654;
  --tx: #93a1a1;
  --mu: #586e75;
  --bd: rgba(42, 161, 152, 0.28);
  --ac: #2aa198;
  --ac2: #268bd2;
  --onac: #002b36;
  --sh: 0 12px 36px rgba(0,0,0,0.6);
  --b1: #2aa198;
  --b2: #859900;
  --bu: rgba(133, 153, 0, 0.2);
  --but: #859900;
  --be: rgba(220, 50, 47, 0.2);
  --bet: #dc322f;
  --bek: transparent;
  --pos: #859900;
  --neg: #dc322f;
  --t-bg: #00212b;
  --t-surface: #073642;
  --t-border: #0e4e5e;
  --t-text: #93a1a1;
  --t-header: #073642;
  --t-hover: #0f4a59;
  --t-shadow: rgba(0, 0, 0, 0.5);
  color-scheme: dark;
}

:root[data-theme=monokai] {
  --bg: #1c1d1a;
  --card: rgba(39, 40, 34, 0.90);
  --surface-1: #272822;
  --surface-2: #383a30;
  --tx: #f8f8f2;
  --mu: #a6a28c;
  --bd: rgba(230, 219, 116, 0.25);
  --ac: #e6db74;
  --ac2: #fd971f;
  --onac: #272822;
  --sh: 0 12px 36px rgba(0,0,0,0.6);
  --b1: #e6db74;
  --b2: #a6e22e;
  --bu: rgba(166, 226, 46, 0.2);
  --but: #a6e22e;
  --be: rgba(249, 38, 114, 0.2);
  --bet: #f92672;
  --bek: transparent;
  --pos: #a6e22e;
  --neg: #f92672;
  --t-bg: #1c1d1a;
  --t-surface: #272822;
  --t-border: #49483e;
  --t-text: #f8f8f2;
  --t-header: #272822;
  --t-hover: #3e3d32;
  --t-shadow: rgba(0, 0, 0, 0.5);
  color-scheme: dark;
}

/* Theme Popovers & Cards */
.theme-picker-popover {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 330px;
  max-height: 480px;
  overflow-y: auto;
  background: var(--card);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid var(--bd);
  border-radius: 14px;
  box-shadow: var(--sh);
  padding: 12px;
  z-index: 1003;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.theme-opt-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
  border: 1px solid transparent;
  background: color-mix(in srgb, var(--card) 90%, var(--bg));
}
.theme-opt-item:hover {
  background: color-mix(in srgb, var(--card) 75%, var(--ac));
  border-color: var(--ac);
}
.theme-opt-item.active {
  border-color: var(--ac);
  background: color-mix(in srgb, var(--ac) 15%, var(--card));
  font-weight: 700;
}
.theme-swatch-circle {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.25);
  flex-shrink: 0;
}
`;

// Insert newThemesCss before </style>
html = html.replace('</style>', newThemesCss + '\n</style>');
console.log('Injected new themes CSS');

// ============================================================
// 2. EXPAND THEMES DICTIONARY IN JAVASCRIPT
// ============================================================
const oldThemesDef = `THEMES.nanobana={n:'🤖 Newman AI',dk:1,fg:'#facc15',mid:'#94a3b8',lt:'#334155',up:'#34d399',dn:'#f87171',gr:'#10b981',rd:'#ef4444',sw:['#070a13','#facc15']};`;

const newThemesDef = `THEMES.nanobana={n:'🤖 Newman AI',dk:1,fg:'#facc15',mid:'#94a3b8',lt:'#334155',up:'#34d399',dn:'#f87171',gr:'#10b981',rd:'#ef4444',sw:['#070a13','#facc15'],chartBg:'#060913',grid:'rgba(250,204,21,0.06)'};
THEMES.tradingview={n:'📈 TradingView Pro',dk:1,fg:'#d1d4dc',mid:'#787b86',lt:'#2a2e39',up:'#089981',dn:'#f23645',gr:'#089981',rd:'#f23645',sw:['#131722','#2962ff'],chartBg:'#131722',grid:'rgba(42,46,57,0.5)'};
THEMES.bloomberg={n:'🖥️ Bloomberg Terminal',dk:1,fg:'#ff9900',mid:'#b36b00',lt:'#332200',up:'#00ff66',dn:'#ff3333',gr:'#00ff66',rd:'#ff3333',sw:['#000000','#ff9900'],chartBg:'#000000',grid:'rgba(255,153,0,0.08)'};
THEMES.cyberpunk={n:'⚡ Cyberpunk Neon',dk:1,fg:'#fce7f3',mid:'#c084fc',lt:'#241254',up:'#00f5ff',dn:'#ff007f',gr:'#00f5ff',rd:'#ff007f',sw:['#0c0721','#f43f5e'],chartBg:'#0c0721',grid:'rgba(244,63,94,0.08)'};
THEMES.dracula={n:'🧛 Dracula Pro',dk:1,fg:'#f8f8f2',mid:'#8be9fd',lt:'#44475a',up:'#50fa7b',dn:'#ff5555',gr:'#50fa7b',rd:'#ff5555',sw:['#282a36','#bd93f9'],chartBg:'#1e1f29',grid:'rgba(189,147,249,0.07)'};
THEMES.nord={n:'🧊 Nordic Frost',dk:1,fg:'#eceff4',mid:'#909bb0',lt:'#434c5e',up:'#a3be8c',dn:'#bf616a',gr:'#a3be8c',rd:'#bf616a',sw:['#242933','#88c0d0'],chartBg:'#242933',grid:'rgba(136,192,208,0.07)'};
THEMES.matrix={n:'📟 Matrix Green',dk:1,fg:'#00ff41',mid:'#22c55e',lt:'#0a2e10',up:'#00ff41',dn:'#ff3b30',gr:'#00ff41',rd:'#ff3b30',sw:['#020902','#00ff41'],chartBg:'#020902',grid:'rgba(0,255,65,0.08)'};
THEMES.solarized={n:'🪐 Solarized Dark',dk:1,fg:'#93a1a1',mid:'#586e75',lt:'#0e4e5e',up:'#859900',dn:'#dc322f',gr:'#859900',rd:'#dc322f',sw:['#00212b','#2aa198'],chartBg:'#00212b',grid:'rgba(42,161,152,0.08)'};
THEMES.monokai={n:'🎨 Monokai Gold',dk:1,fg:'#f8f8f2',mid:'#a6a28c',lt:'#49483e',up:'#a6e22e',dn:'#f92672',gr:'#a6e22e',rd:'#f92672',sw:['#1c1d1a','#e6db74'],chartBg:'#1c1d1a',grid:'rgba(230,219,116,0.07)'};`;

html = html.replace(oldThemesDef, newThemesDef);
console.log('Expanded THEMES definition with 8 new themes');

// ============================================================
// 3. ENHANCE getActiveChartTheme() & mkc(el) & draw()
// ============================================================
const oldMkc = `function mkc(el){
  const dk=THEMES[document.documentElement.dataset.theme].dk;
  const g=dk?'rgba(255,255,255,.08)':'rgba(0,0,0,.06)';
  return LightweightCharts.createChart(el,{
    autoSize:true,
    layout:{
      background:{type:'solid',color:'transparent'},
      textColor:MID,
      fontFamily:"'Inter',system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif"
    },
    grid:{
      vertLines:{color:g,style:LightweightCharts.LineStyle.Dotted},
      horzLines:{color:g,style:LightweightCharts.LineStyle.Dotted}
    },
    crosshair:{
      mode:LightweightCharts.CrosshairMode.Normal,
      vertLine:{color:colorMixAc(0.4),width:1,style:LightweightCharts.LineStyle.Dashed},
      horzLine:{color:colorMixAc(0.4),width:1,style:LightweightCharts.LineStyle.Dashed}
    },
    rightPriceScale:{
      borderColor:g,
      scaleMargins:{top:0.08,bottom:0.15}
    },
    timeScale:{
      borderColor:g,
      timeVisible:true,
      secondsVisible:false
    }
  });
}`;

const newMkc = `function getActiveChartTheme() {
  const chartKey = (CH && CH.chartTheme && CH.chartTheme !== 'auto') 
    ? CH.chartTheme 
    : (document.documentElement.dataset.theme || 'nanobana');
  return THEMES[chartKey] || THEMES.nanobana;
}

function mkc(el){
  const T = getActiveChartTheme();
  const dk = T.dk;
  const isDedicatedChartTheme = (CH && CH.chartTheme && CH.chartTheme !== 'auto');
  const chartBg = isDedicatedChartTheme ? (T.chartBg || (dk ? '#0f1420' : '#ffffff')) : 'transparent';
  const g = T.grid || (dk ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.06)');
  const midColor = T.mid || (dk ? '#94a3b8' : '#64748b');
  const crosshairColor = T.sw ? T.sw[0] : (dk ? '#38bdf8' : '#2563eb');

  return LightweightCharts.createChart(el,{
    autoSize:true,
    layout:{
      background:{type:'solid',color:chartBg},
      textColor:midColor,
      fontFamily:"'Inter',system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif"
    },
    grid:{
      vertLines:{color:g,style:LightweightCharts.LineStyle.Dotted},
      horzLines:{color:g,style:LightweightCharts.LineStyle.Dotted}
    },
    crosshair:{
      mode:LightweightCharts.CrosshairMode.Normal,
      vertLine:{color:crosshairColor,width:1,style:LightweightCharts.LineStyle.Dashed},
      horzLine:{color:crosshairColor,width:1,style:LightweightCharts.LineStyle.Dashed}
    },
    rightPriceScale:{
      borderColor:g,
      scaleMargins:{top:0.08,bottom:0.15}
    },
    timeScale:{
      borderColor:g,
      timeVisible:true,
      secondsVisible:false
    }
  });
}`;

html = html.replace(oldMkc, newMkc);
console.log('Updated mkc() with getActiveChartTheme()');

// Update candle rendering in draw() to use getActiveChartTheme()
html = html.replace(
  `let cs;const ty=CH.type;
  if(ty==='line'||ty==='area'){
    cs=ty==='line'?MC.addLineSeries({color:FG,lineWidth:2}):MC.addAreaSeries({lineColor:FG,topColor:FG+'44',bottomColor:FG+'05'});`,
  `let cs;const ty=CH.type;
  const cT = getActiveChartTheme();
  const cUp = cT.gr || cT.up;
  const cDn = cT.rd || cT.dn;
  const cFg = cT.fg || FG;
  if(ty==='line'||ty==='area'){
    cs=ty==='line'?MC.addLineSeries({color:cFg,lineWidth:2}):MC.addAreaSeries({lineColor:cFg,topColor:cFg+'44',bottomColor:cFg+'05'});`
);

html = html.replace(
  `else if(ty==='bar'){cs=MC.addBarSeries({upColor:GR,downColor:RD});cs.setData(c)}
  else if(ty==='baseline'){cs=MC.addBaselineSeries({baseValue:{type:'price',price:c[0].close},topLineColor:GR,bottomLineColor:RD});cs.setData(c.map(x=>({time:x.time,value:x.close})))}
  else if(ty==='hlc'){cs=MC.addBarSeries({upColor:GR,downColor:RD,openVisible:false});cs.setData(c)}
  else if(ty==='step'){cs=MC.addLineSeries({color:FG,lineWidth:2,lineType:1});cs.setData(c.map(x=>({time:x.time,value:x.close})))}
  else if(ty==='hollow'){
    cs=MC.addCandlestickSeries({upColor:'transparent',downColor:RD,borderUpColor:GR,borderDownColor:RD,wickUpColor:GR,wickDownColor:RD});
    cs.setData(c);
  }
  else{
    cs=MC.addCandlestickSeries({upColor:GR,downColor:RD,borderUpColor:GR,borderDownColor:RD,wickUpColor:GR,wickDownColor:RD});`,
  `else if(ty==='bar'){cs=MC.addBarSeries({upColor:cUp,downColor:cDn});cs.setData(c)}
  else if(ty==='baseline'){cs=MC.addBaselineSeries({baseValue:{type:'price',price:c[0].close},topLineColor:cUp,bottomLineColor:cDn});cs.setData(c.map(x=>({time:x.time,value:x.close})))}
  else if(ty==='hlc'){cs=MC.addBarSeries({upColor:cUp,downColor:cDn,openVisible:false});cs.setData(c)}
  else if(ty==='step'){cs=MC.addLineSeries({color:cFg,lineWidth:2,lineType:1});cs.setData(c.map(x=>({time:x.time,value:x.close})))}
  else if(ty==='hollow'){
    cs=MC.addCandlestickSeries({upColor:'transparent',downColor:cDn,borderUpColor:cUp,borderDownColor:cDn,wickUpColor:cUp,wickDownColor:cDn});
    cs.setData(c);
  }
  else{
    cs=MC.addCandlestickSeries({upColor:cUp,downColor:cDn,borderUpColor:cUp,borderDownColor:cDn,wickUpColor:cUp,wickDownColor:cDn});`
);

console.log('Updated candle series in draw() to use theme up/dn colors');

// ============================================================
// 4. CHART THEME POPOVER & TOOLBAR BUTTON
// ============================================================
// Add chartThemePopover in .cbox next to displayPopover
const oldPopovers = `<div id="displayPopover" class="tv-popover" style="display:none;width:340px"></div>`;
const newPopovers = `<div id="displayPopover" class="tv-popover" style="display:none;width:340px"></div>
    <div id="chartThemePopover" class="tv-popover" style="display:none;width:340px"></div>`;

html = html.replace(oldPopovers, newPopovers);
console.log('Injected chartThemePopover DOM element');

// Add Chart Theme functions in JS
const chartThemeJs = `
// ============================================================
// 🎨 DEDICATED CHART THEME CONTROLLER
// ============================================================
function setChartTheme(themeKey, syncSite = false) {
  if (!CH) return;
  CH.chartTheme = themeKey;
  try { localStorage.setItem('fs_chart_theme', themeKey); } catch(e) {}
  if (syncSite && themeKey !== 'auto' && typeof applyTheme === 'function') {
    applyTheme(themeKey);
  }
  closeAllChartPopovers();
  if (typeof draw === 'function') draw();
  if (typeof toast === 'function') {
    const tName = themeKey === 'auto' ? 'Auto (Follows Site)' : (THEMES[themeKey] ? THEMES[themeKey].n : themeKey);
    toast('Chart Theme set to: ' + tName, 'pos');
  }
}

function renderChartThemePopover() {
  const pop = document.getElementById('chartThemePopover');
  if (!pop) return;

  const curChartTheme = (CH && CH.chartTheme) ? CH.chartTheme : 'auto';
  const siteTheme = document.documentElement.dataset.theme || 'nanobana';

  let listHtml = \`
    <div class="theme-opt-item \${curChartTheme === 'auto' ? 'active' : ''}" onclick="setChartTheme('auto')">
      <div style="display:flex;align-items:center;gap:8px">
        <span style="font-size:16px">🔄</span>
        <div>
          <b style="font-size:12.5px;display:block">Auto (Sync with Website)</b>
          <span style="font-size:10.5px;color:var(--mu)">Currently: \${THEMES[siteTheme] ? THEMES[siteTheme].n : siteTheme}</span>
        </div>
      </div>
      \${curChartTheme === 'auto' ? '<span style="color:var(--pos);font-weight:900">✓</span>' : ''}
    </div>
  \`;

  Object.entries(THEMES).forEach(([k, v]) => {
    const isAct = (curChartTheme === k);
    listHtml += \`
      <div class="theme-opt-item \${isAct ? 'active' : ''}" onclick="setChartTheme('\${k}')">
        <div style="display:flex;align-items:center;gap:8px">
          <div class="theme-swatch-circle" style="background:linear-gradient(135deg,\${v.sw[0]},\${v.sw[1]})"></div>
          <div>
            <b style="font-size:12.5px;display:block">\${v.n}</b>
            <span style="font-size:10.5px;color:var(--mu)">\${v.dk ? '🌙 Dark' : '☀️ Light'} • Up: <span style="color:\${v.gr}">\${v.gr}</span> Dn: <span style="color:\${v.rd}">\${v.rd}</span></span>
          </div>
        </div>
        \${isAct ? '<span style="color:var(--pos);font-weight:900">✓</span>' : ''}
      </div>
    \`;
  });

  pop.innerHTML = \`
    <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid var(--bd)">
      <b style="font-size:13.5px;display:flex;align-items:center;gap:6px">🎨 Chart Color Theme</b>
      <button class="cb" onclick="closeAllChartPopovers()" style="padding:2px 8px;font-size:12px;cursor:pointer">✕</button>
    </div>
    <div style="font-size:11.5px;color:var(--mu);margin-bottom:8px">Select a specialized color theme for the candlestick chart, grid, and background:</div>
    <div style="max-height:300px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;padding-right:2px">
      \${listHtml}
    </div>
    <div style="display:flex;align-items:center;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--bd)">
      <button class="p" onclick="if(CH && CH.chartTheme && CH.chartTheme!=='auto') applyTheme(CH.chartTheme); closeAllChartPopovers();" style="flex:1;padding:6px 10px;font-size:11.5px;font-weight:700;border-radius:6px;cursor:pointer">
        🌐 Sync to Entire Website
      </button>
    </div>
  \`;
}

function toggleChartThemeMenu(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  const pop = document.getElementById('chartThemePopover');
  if (!pop) return;
  const isVis = pop.style.display === 'block';
  closeAllChartPopovers();
  if (!isVis) {
    renderChartThemePopover();
    pop.style.display = 'block';
    const btn = e ? e.currentTarget : null;
    if (btn) {
      const rect = btn.getBoundingClientRect();
      const cbox = document.querySelector('.cbox');
      if (cbox) {
        const cRect = cbox.getBoundingClientRect();
        pop.style.top = (rect.bottom - cRect.top + 6) + 'px';
        pop.style.left = Math.max(10, Math.min(rect.left - cRect.left, cRect.width - 350)) + 'px';
      }
    }
  }
}
`;

// Insert chartThemeJs before function closeAllChartPopovers
html = html.replace(
  'function closeAllChartPopovers(){',
  chartThemeJs + '\nfunction closeAllChartPopovers(){\n  const pTheme = document.getElementById("chartThemePopover"); if(pTheme) pTheme.style.display="none";'
);
console.log('Injected Chart Theme JS controllers');

// In ui(), add the Chart Theme button to #tools
const oldUiButtons = `  // 6. Display Settings Dropdown
  const displayBtn = \`<button class="tv-btn \${(CH.log || CH.scaleMode==='percent' || CH.invertScale)?'on':''}" onclick="toggleDisplayMenu(event)" title="Display, Scale &amp; Grid Settings">
    ⚙️ <span>Display</span> ▾
  </button>\`;`;

const newUiButtons = `  // 6. Display Settings Dropdown
  const displayBtn = \`<button class="tv-btn \${(CH.log || CH.scaleMode==='percent' || CH.invertScale)?'on':''}" onclick="toggleDisplayMenu(event)" title="Display, Scale &amp; Grid Settings">
    ⚙️ <span>Display</span> ▾
  </button>\`;

  // 6.5 Chart Theme Dropdown
  const curChThemeKey = (CH && CH.chartTheme && CH.chartTheme !== 'auto') ? CH.chartTheme : (document.documentElement.dataset.theme || 'nanobana');
  const curChThemeObj = THEMES[curChThemeKey] || THEMES.nanobana;
  const chartThemeLabel = (CH && CH.chartTheme && CH.chartTheme !== 'auto') ? curChThemeObj.n.split(' ')[1] || 'Custom' : 'Theme';
  const chartThemeBtn = \`<button class="tv-btn \${(CH.chartTheme && CH.chartTheme !== 'auto') ? 'on' : ''}" onclick="toggleChartThemeMenu(event)" title="Chart Theme &amp; Color Palette">
    <div style="display:inline-flex;align-items:center;gap:5px">
      <span class="theme-swatch-circle" style="width:12px;height:12px;background:linear-gradient(135deg,\${curChThemeObj.sw[0]},\${curChThemeObj.sw[1]})"></span>
      <span>🎨 \${chartThemeLabel}</span> ▾
    </div>
  </button>\`;`;

html = html.replace(oldUiButtons, newUiButtons);

// Also add chartThemeBtn to innerHTML of tools in ui()
html = html.replace(
  'displayBtn + divider +',
  'displayBtn + chartThemeBtn + divider +'
);
console.log('Added Chart Theme button to #tools toolbar');

// ============================================================
// 5. TOPBAR THEME PICKER POPOVER & CYCLER
// ============================================================
// Update the Topbar Theme button to open the Theme Picker Popover
const oldTopbarThemeHtml = `<button class="topbar-theme-btn" onclick="cycleRemixTheme()" title="Toggle Dark/Light Theme">
    <span id="remixThemeIcon">🌙</span>
  </button>`;

const newTopbarThemeHtml = `<div style="position:relative">
    <button class="topbar-theme-btn" id="topbarThemePickerBtn" onclick="toggleThemePickerPopover(event)" title="Choose Website Theme (17 Themes)">
      <span id="remixThemeIcon">🎨</span>
    </button>
    <div id="themePickerPopover" class="theme-picker-popover" style="display:none" onclick="event.stopPropagation()"></div>
  </div>`;

html = html.replace(oldTopbarThemeHtml, newTopbarThemeHtml);
console.log('Updated Topbar Theme button with popover container');

// Add toggleThemePickerPopover and updated cycleRemixTheme
const topbarThemeJs = `
// ============================================================
// 🌐 TOPBAR THEME PALETTE CONTROLLER (17 Themes)
// ============================================================
function toggleThemePickerPopover(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  const pop = document.getElementById('themePickerPopover');
  if (!pop) return;
  const isVis = pop.style.display === 'flex';
  if (isVis) {
    pop.style.display = 'none';
  } else {
    renderTopbarThemePopover();
    pop.style.display = 'flex';
  }
}

function closeThemePickerPopover() {
  const pop = document.getElementById('themePickerPopover');
  if (pop) pop.style.display = 'none';
}

function renderTopbarThemePopover() {
  const pop = document.getElementById('themePickerPopover');
  if (!pop) return;
  const curTheme = document.documentElement.dataset.theme || 'nanobana';

  const darkThemes = Object.entries(THEMES).filter(([k, v]) => v.dk);
  const lightThemes = Object.entries(THEMES).filter(([k, v]) => !v.dk);

  const renderSection = (title, list) => \`
    <div style="font-size:11px;font-weight:800;color:var(--mu);text-transform:uppercase;letter-spacing:0.5px;margin:6px 0 3px">\${title}</div>
    <div style="display:flex;flex-direction:column;gap:3px">
      \${list.map(([k, v]) => {
        const isAct = (curTheme === k);
        return \`
          <div class="theme-opt-item \${isAct ? 'active' : ''}" onclick="applyTheme('\${k}'); closeThemePickerPopover();">
            <div style="display:flex;align-items:center;gap:8px">
              <div class="theme-swatch-circle" style="background:linear-gradient(135deg,\${v.sw[0]},\${v.sw[1]})"></div>
              <span style="font-size:12.5px;font-weight:\${isAct?'800':'600'}">\${v.n}</span>
            </div>
            \${isAct ? '<span style="color:var(--pos);font-weight:900">✓</span>' : ''}
          </div>
        \`;
      }).join('')}
    </div>
  \`;

  pop.innerHTML = \`
    <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:8px;border-bottom:1px solid var(--bd)">
      <b style="font-size:13.5px;display:flex;align-items:center;gap:6px">🎨 Website Theme Palette</b>
      <div style="display:flex;align-items:center;gap:6px">
        <button class="cb" onclick="cycleRemixTheme(); renderTopbarThemePopover();" style="padding:2px 7px;font-size:11px;font-weight:700" title="Cycle Next Theme (t)">⚡ Next</button>
        <button class="cb" onclick="closeThemePickerPopover()" style="padding:2px 6px;font-size:12px">✕</button>
      </div>
    </div>
    \${renderSection('🌙 Dark & Terminal Themes (' + darkThemes.length + ')', darkThemes)}
    \${renderSection('☀️ Light & Clean Themes (' + lightThemes.length + ')', lightThemes)}
  \`;
}

// Global click outside listener to close theme popovers
document.addEventListener('click', (e) => {
  const p1 = document.getElementById('themePickerPopover');
  const b1 = document.getElementById('topbarThemePickerBtn');
  if (p1 && p1.style.display === 'flex' && !p1.contains(e.target) && !b1?.contains(e.target)) {
    p1.style.display = 'none';
  }
  const p2 = document.getElementById('chartThemePopover');
  if (p2 && p2.style.display === 'block' && !p2.contains(e.target) && !e.target.closest('[onclick*="toggleChartThemeMenu"]')) {
    p2.style.display = 'none';
  }
});
`;

// Replace old cycleRemixTheme with full 17-theme cycle & call to applyTheme
html = html.replace(
  /function cycleRemixTheme\(\) \{[\s\S]*?const icon = document\.getElementById\('remixThemeIcon'\);[\s\S]*?icon\.textContent = nextTheme === 'light' \? '☀️' : nextTheme === 'dark' \? '🌙' : '🌓';\s*\}/,
  `function cycleRemixTheme() {
  const themesList = Object.keys(THEMES);
  const curTheme = document.documentElement.dataset.theme || 'nanobana';
  let nextIdx = (themesList.indexOf(curTheme) + 1) % themesList.length;
  const nextTheme = themesList[nextIdx];
  if (typeof applyTheme === 'function') {
    applyTheme(nextTheme);
  } else {
    document.documentElement.dataset.theme = nextTheme;
    try { localStorage.setItem('fs_theme', nextTheme); } catch(e) {}
  }
  const icon = document.getElementById('remixThemeIcon');
  if (icon) icon.textContent = THEMES[nextTheme]?.dk ? '🌙' : '☀️';
  if (typeof toast === 'function') toast('Applied Theme: ' + (THEMES[nextTheme]?.n || nextTheme), 'pos');
}`
);

// Insert topbarThemeJs
html = html.replace('function cycleRemixTheme()', topbarThemeJs + '\nfunction cycleRemixTheme()');
console.log('Injected Topbar Theme Palette controller');

fs.writeFileSync(path, html, 'utf8');
console.log('Saved index.html, new size:', html.length);
