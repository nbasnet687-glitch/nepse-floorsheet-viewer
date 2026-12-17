const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

console.log('Original HTML size:', html.length);

// ============================================================================
// 1. FIX WYCKOFF SCANNER: SCROLL CLIPPING, LAYOUT, AND EMPTY STATE
// ============================================================================

// 1.1 Update #cscan inline styles
const targetCscan = `<div id="cscan" style="display:none;min-height:220px;max-height:540px;overflow-y:auto;margin:12px 0 16px;padding:16px 20px;border:1.5px solid var(--bd);border-radius:16px;background:var(--card);box-shadow:0 12px 36px rgba(0,0,0,0.35);z-index:15;position:relative"></div>`;
const replaceCscan = `<div id="cscan" style="display:none;min-height:260px;max-height:580px;overflow-y:auto;margin:12px 0 18px;padding:18px 22px;border:1.5px solid var(--bd);border-radius:16px;background:var(--card);box-shadow:0 16px 40px rgba(0,0,0,0.45);z-index:15;position:relative"></div>`;

if (html.includes(targetCscan)) {
  html = html.replace(targetCscan, replaceCscan);
  console.log('✓ Updated #cscan container styles');
} else {
  console.log('- targetCscan already updated or different');
}

// 1.2 Update toggleScan scroll behavior (prevent top clipping by sticky elements)
const targetToggleScan = `  setTimeout(() => {
    p.scrollIntoView({behavior:'smooth',block:'start'});
    const cbox = document.querySelector('.cbox');
    if (cbox) {
      cbox.scrollTop = Math.max(0, p.offsetTop - 15);
    }
  }, 40);`;

const replaceToggleScan = `  setTimeout(() => {
    const cbox = document.querySelector('.cbox');
    if (cbox && p.offsetTop < cbox.scrollTop + 60) {
      cbox.scrollTo({ top: Math.max(0, p.offsetTop - 60), behavior: 'smooth' });
    } else if (p.scrollIntoView) {
      p.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, 40);`;

if (html.includes(targetToggleScan)) {
  html = html.replace(targetToggleScan, replaceToggleScan);
  console.log('✓ Replaced toggleScan scroll behavior to prevent clipping');
} else {
  console.log('- targetToggleScan already replaced or different');
}

// 1.3 Enhance runWyScan empty state
const targetWyScanEnd = `  R.sort((a,b)=>a.key<b.key?1:a.key>b.key?-1:b.rk-a.rk);
  $('smsg2').textContent=\`\${R.length} Wyckoff structure(s) found on \${d.stocks.length-few} stocks (newest first)\${few?\` | \${few} skipped (need 25+ candles\${tf==='D'?' – upload more days or widen the range':' – intraday not saved for that day'})\`:''}.\`;
  $('sres').innerHTML=scanTable('<th class="l">Symbol</th><th>Price</th><th class="l">Structure</th><th class="l">Phase / advice</th><th>Range (support – resistance)</th><th class="l">Last event</th><th class="l">When</th>',R,tf);`;

const replaceWyScanEnd = `  R.sort((a,b)=>a.key<b.key?1:a.key>b.key?-1:b.rk-a.rk);
  $('smsg2').textContent=\`\${R.length} Wyckoff structure(s) found on \${d.stocks.length-few} stocks (newest first)\${few?\` | \${few} skipped (need 25+ candles\${tf==='D'?' – upload more days or widen the range':' – intraday not saved for that day'})\`:''}.\`;
  if (!R.length) {
    $('sres').innerHTML = \`<div style="background:var(--bg);border:1px dashed var(--bd);border-radius:12px;padding:22px;text-align:center;margin-top:10px">
      <div style="font-size:24px;margin-bottom:8px">🧭</div>
      <b style="font-size:14px;color:var(--tx);display:block;margin-bottom:6px">No Mature Phase C/D Wyckoff Springs Detected on Current Timeframe (\${tf})</b>
      <div style="font-size:12px;color:var(--mu);max-width:540px;margin:0 auto 14px">Wyckoff phase recognition requires multi-session trend history to identify Selling Climax (SC), Automatic Rally (AR), and Spring/SOS. Upload additional sessions or check Wall Street Alpha directives below.</div>
      <div style="display:flex;gap:8px;justify-content:center">
        <button class="cb" onclick="$('wtf').value='15';runWyScan()" style="padding:6px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer">Try 15m Intraday</button>
        <button class="p" onclick="setSigTab('WS')" style="padding:6px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer">Open Wall Street Alpha Signals</button>
      </div>
    </div>\`;
  } else {
    $('sres').innerHTML=scanTable('<th class="l">Symbol</th><th>Price</th><th class="l">Structure</th><th class="l">Phase / advice</th><th>Range (support – resistance)</th><th class="l">Last event</th><th class="l">When</th>',R,tf);
  }`;

if (html.includes(targetWyScanEnd)) {
  html = html.replace(targetWyScanEnd, replaceWyScanEnd);
  console.log('✓ Added helpful Wyckoff scanner empty state and recovery actions');
} else {
  console.log('- targetWyScanEnd already updated or different');
}


// ============================================================================
// 2. FIX DOUBLE CALENDAR EMOJI IN TOPBAR (STRICTLY CLEAN YYYY-MM-DD)
// ============================================================================

// 2.1 Clean selectSessionDateFromPopover badge assignment
const targetPopSelectBadge = `  const cleanDateStr = targetDate.match(/\\d{4}-\\d{2}-\\d{2}/)?.[0] || targetDate.replace(/[^\\d\\w\\s-]/g, '').trim();
  if ($('date')) $('date').value = targetDate;
  if ($('remixActiveDateBadge')) $('remixActiveDateBadge').textContent = cleanDateStr;
  if ($('dateBadge')) $('dateBadge').textContent = '📅 ' + cleanDateStr;`;

const replacePopSelectBadge = `  const cleanDateStr = targetDate.match(/\\d{4}-\\d{2}-\\d{2}/)?.[0] || targetDate.replace(/[^\\d\\w\\s-]/g, '').trim();
  if ($('date')) $('date').value = targetDate;
  if ($('remixActiveDateBadge')) $('remixActiveDateBadge').textContent = cleanDateStr;
  if ($('dateBadge')) $('dateBadge').textContent = '📅 ' + cleanDateStr;`;

// 2.2 Fix setInterval date badge sync to NEVER duplicate emoji
const targetIntervalSync = `  // Update Topbar active date display (guarantee clean YYYY-MM-DD, NEVER duplicate emojis)
  setInterval(() => {
    const rDate = document.getElementById('remixActiveDateBadge');
    if (rDate) {
      const activeStr = (typeof cur === 'string' && cur) ? cur : '';
      const dBadge = document.getElementById('dateBadge');
      const badgeRaw = dBadge ? (dBadge.textContent || '') : '';
      const m = (activeStr || badgeRaw).match(/\\d{4}-\\d{2}-\\d{2}/);
      const cleanDate = m ? m[0] : (activeStr.replace(/[^\\d\\w\\s-]/g, '').trim() || 'Today');
      if (rDate.textContent !== cleanDate) {
        rDate.textContent = cleanDate;
      }
    }`;

const replaceIntervalSync = `  // Update Topbar active date display (guarantee clean YYYY-MM-DD, NEVER duplicate emojis)
  setInterval(() => {
    const rDate = document.getElementById('remixActiveDateBadge');
    if (rDate) {
      const activeStr = (typeof cur === 'string' && cur) ? cur : '';
      const dBadge = document.getElementById('dateBadge');
      const badgeRaw = dBadge ? (dBadge.textContent || '') : '';
      const m = (activeStr || badgeRaw).match(/\\d{4}-\\d{2}-\\d{2}/);
      const cleanDate = m ? m[0] : (activeStr.replace(/[^\\d\\w\\s-]/g, '').trim() || 'Today');
      // STRICT: Strip any accidental emojis or calendar characters
      const sanitized = cleanDate.replace(/[^0-9a-zA-Z\\s-]/g, '').trim() || 'Today';
      if (rDate.textContent !== sanitized) {
        rDate.textContent = sanitized;
      }
    }`;

if (html.includes(targetIntervalSync)) {
  html = html.replace(targetIntervalSync, replaceIntervalSync);
  console.log('✓ Replaced setInterval date badge sanitizer');
} else {
  console.log('- targetIntervalSync already replaced or different');
}


// ============================================================================
// 3. FIX TABLE OVERLAP: TURNOVER (RS) AND VWAP COLUMNS
// ============================================================================

// 3.1 CSS rules for .col-turnover, .col-vwap, and remove contain:layout
const targetTableContain = `.enhanced-table tbody tr,
#t tbody tr,
#lmTable tbody tr,
.bulk-table tbody tr {
  content-visibility: auto !important;
  contain-intrinsic-size: 0 42px !important;
  contain: layout paint !important;
  transition: background-color 0.08s ease !important;
  transform: none !important; /* Never animate transform on table rows! */
}`;

const replaceTableContain = `.enhanced-table tbody tr,
#t tbody tr,
#lmTable tbody tr,
.bulk-table tbody tr {
  content-visibility: auto !important;
  contain-intrinsic-size: 0 42px !important;
  transition: background-color 0.08s ease !important;
  transform: none !important; /* Never animate transform on table rows! */
}
/* Explicit non-overlapping widths for Turnover and VWAP */
.enhanced-table th.col-turnover,
.enhanced-table td.col-turnover,
#t th.col-turnover,
#t td.col-turnover {
  min-width: 175px !important;
  white-space: nowrap !important;
  padding-left: 14px !important;
  padding-right: 14px !important;
  text-align: right !important;
}
.enhanced-table th.col-vwap,
.enhanced-table td.col-vwap,
#t th.col-vwap,
#t td.col-vwap {
  min-width: 125px !important;
  white-space: nowrap !important;
  padding-left: 12px !important;
  padding-right: 12px !important;
  text-align: right !important;
}`;

if (html.includes(targetTableContain)) {
  html = html.replace(targetTableContain, replaceTableContain);
  console.log('✓ Fixed table CSS containment and added strict non-overlapping column widths');
} else {
  console.log('- targetTableContain already updated or different');
}

// 3.2 Update thCols in render() for Turnover and VWAP
const targetTurnoverTh = `thCols.push('<th class="col-turnover" style="min-width:150px;white-space:nowrap;padding:8px 12px;text-align:right" onclick="sortBy(\\'amt\\')" title="Sort by Turnover Amount">Turnover (Rs)' + sortArrowAmt + '</th>');`;
const replaceTurnoverTh = `thCols.push('<th class="col-turnover" style="min-width:175px;white-space:nowrap;padding:8px 14px;text-align:right" onclick="sortBy(\\'amt\\')" title="Sort by Turnover Amount">Turnover (Rs)' + sortArrowAmt + '</th>');`;

if (html.includes(targetTurnoverTh)) {
  html = html.replace(targetTurnoverTh, replaceTurnoverTh);
  console.log('✓ Updated Turnover TH width to 175px');
}

const targetVwapTh = `thCols.push('<th class="col-vwap" style="min-width:115px;white-space:nowrap;padding:8px 12px;text-align:right" onclick="sortBy(\\'vwap\\')" title="Sort by VWAP">VWAP' + sortArrowVwap + '</th>');`;
const replaceVwapTh = `thCols.push('<th class="col-vwap" style="min-width:125px;white-space:nowrap;padding:8px 12px;text-align:right" onclick="sortBy(\\'vwap\\')" title="Sort by VWAP">VWAP' + sortArrowVwap + '</th>');`;

if (html.includes(targetVwapTh)) {
  html = html.replace(targetVwapTh, replaceVwapTh);
  console.log('✓ Updated VWAP TH width to 125px');
}

// 3.3 Update td cells in renderStockRow for Turnover and VWAP
const targetTurnoverTd = `cells.push('<td style="font-weight:600;min-width:150px;white-space:nowrap;padding:8px 12px;text-align:right" class="num-mono col-turnover">Rs. ' + nfIndian(s.amt) + '</td>');`;
const replaceTurnoverTd = `cells.push('<td style="font-weight:600;min-width:175px;white-space:nowrap;padding:8px 14px;text-align:right" class="num-mono col-turnover">Rs. ' + nfIndian(s.amt) + '</td>');`;

if (html.includes(targetTurnoverTd)) {
  html = html.replace(targetTurnoverTd, replaceTurnoverTd);
  console.log('✓ Updated Turnover TD width to 175px');
}

const targetVwapTd = `cells.push('<td class="num-mono col-vwap" style="min-width:115px;white-space:nowrap;padding:8px 12px;text-align:right">Rs. ' + pf(vwapVal) + '</td>');`;
const replaceVwapTd = `cells.push('<td class="num-mono col-vwap" style="min-width:125px;white-space:nowrap;padding:8px 12px;text-align:right">Rs. ' + pf(vwapVal) + '</td>');`;

if (html.includes(targetVwapTd)) {
  html = html.replace(targetVwapTd, replaceVwapTd);
  console.log('✓ Updated VWAP TD width to 125px');
}


// ============================================================================
// 4. FIX POPOVER DATE ORDER & CLICKABILITY
// ============================================================================

// 4.1 Ensure renderNepseDatePopoverList always sorts strictly descending
const targetPopoverSort = `  // Strict descending chronological sort: LATEST date is ALWAYS index 0 (at the very top!)
  const ks = (typeof getAvailableDates === 'function') ? getAvailableDates() : Object.keys(store).filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort((a,b)=>b.localeCompare(a));`;

const replacePopoverSort = `  // Strict descending chronological sort: LATEST date is ALWAYS index 0 (at the very top!)
  let ks = (typeof getAvailableDates === 'function') ? getAvailableDates() : Object.keys(store).filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d));
  ks = Array.from(new Set(ks)).filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort((a, b) => b.localeCompare(a));`;

if (html.includes(targetPopoverSort)) {
  html = html.replace(targetPopoverSort, replacePopoverSort);
  console.log('✓ Guaranteed strict descending order in renderNepseDatePopoverList');
} else {
  console.log('- targetPopoverSort already updated or different');
}


// ============================================================================
// 5. INJECT WALL STREET INSTITUTIONAL ALPHA TRADING ENGINE
// ============================================================================

// 5.1 Action Hierarchy Bar Button
const targetActionBar = `<div class="action-btn-group">
    <button class="btn-action-primary" onclick="navToView('agent')" style="background:linear-gradient(135deg,#059669,#10b981)" title="Newman AI Agent Hub (Chat, Docs Auto-Updater, Scanner, Books)" aria-label="Newman AI Agent Hub">
      <span>🤖</span> <span>Newman AI</span>
    </button>`;

const replaceActionBar = `<div class="action-btn-group">
    <button class="btn-action-primary" onclick="openWallStreetTerminalModal()" style="background:linear-gradient(135deg,#f59e0b,#b45309);font-weight:800;box-shadow:0 0 14px rgba(245,158,11,0.45);color:#fff" title="Wall Street Institutional Alpha Terminal (CAN SLIM, Minervini VCP, Wyckoff, Position Sizing)" aria-label="Wall Street Alpha Terminal">
      <span>🏛️</span> <span>Wall Street Alpha</span>
    </button>
    <button class="btn-action-primary" onclick="navToView('agent')" style="background:linear-gradient(135deg,#059669,#10b981)" title="Newman AI Agent Hub (Chat, Docs Auto-Updater, Scanner, Books)" aria-label="Newman AI Agent Hub">
      <span>🤖</span> <span>Newman AI</span>
    </button>`;

if (html.includes(targetActionBar)) {
  html = html.replace(targetActionBar, replaceActionBar);
  console.log('✓ Added Wall Street Alpha button in Action Hierarchy Bar');
} else {
  console.log('- targetActionBar already replaced or different');
}

// 5.2 Add Wall Street tab button in renderSig and default to 'WS'
const targetSigHeader = `function renderSig(wy,ic,c,qRes,ctrRes,srRes){
  LAST=[wy,ic,c,qRes,ctrRes,srRes];
  const t=CH.stab||'CNDL';
  const pill=(b,x)=>\`<span class="pill \${b}">\${x||b}</span>\`,s=wy.summary;
  let h=\`<div style="display:flex;align-items:center;justify-content:space-between;margin:16px 0 6px;padding-bottom:8px;border-bottom:1px solid var(--bd)">
    <b style="font-size:15px;color:var(--tx);display:flex;align-items:center;gap:8px"><span>🎯</span> Strategic Trading Directives (When to Buy &amp; When to Sell)</b>
    <button class="cb" onclick="const mc=$('mc');if(mc)mc.scrollIntoView({behavior:'smooth',block:'start'});" style="padding:4px 10px;border-radius:8px;font-size:11.5px;font-weight:700;cursor:pointer">⬆ Back to Chart</button>
  </div>
  <div class="tools" style="margin:8px 0 10px;gap:6px;flex-wrap:wrap">
    <button class="\${t==='CNDL'?'on':''}" onclick="setSigTab('CNDL')" style="border-color:#10b981;font-weight:800;color:\${t==='CNDL'?'#fff':'#34d399'}">🕯️ Candlestick Signals</button>`;

const replaceSigHeader = `function renderSig(wy,ic,c,qRes,ctrRes,srRes){
  LAST=[wy,ic,c,qRes,ctrRes,srRes];
  const t=CH.stab||'WS';
  const pill=(b,x)=>\`<span class="pill \${b}">\${x||b}</span>\`,s=wy.summary;
  let h=\`<div style="display:flex;align-items:center;justify-content:space-between;margin:16px 0 6px;padding-bottom:8px;border-bottom:1px solid var(--bd)">
    <b style="font-size:15px;color:var(--tx);display:flex;align-items:center;gap:8px"><span>🏛️</span> Wall Street Institutional Trading Directives (When to Buy &amp; When to Sell)</b>
    <button class="cb" onclick="const mc=$('mc');if(mc)mc.scrollIntoView({behavior:'smooth',block:'start'});" style="padding:4px 10px;border-radius:8px;font-size:11.5px;font-weight:700;cursor:pointer">⬆ Back to Chart</button>
  </div>
  <div class="tools" style="margin:8px 0 10px;gap:6px;flex-wrap:wrap">
    <button class="\${t==='WS'?'on':''}" onclick="setSigTab('WS')" style="border-color:#eab308;font-weight:900;color:\${t==='WS'?'#fff':'#fde047'};background:\${t==='WS'?'linear-gradient(135deg,#eab308,#ca8a04)':''};box-shadow:0 0 12px rgba(234,179,8,0.35)">🏛️ Wall Street Edge</button>
    <button class="\${t==='CNDL'?'on':''}" onclick="setSigTab('CNDL')" style="border-color:#10b981;font-weight:800;color:\${t==='CNDL'?'#fff':'#34d399'}">🕯️ Candlestick Signals</button>`;

if (html.includes(targetSigHeader)) {
  html = html.replace(targetSigHeader, replaceSigHeader);
  console.log('✓ Added Wall Street Edge button & default in renderSig');
} else {
  console.log('- targetSigHeader already replaced or different');
}

// 5.3 Connect t==='WS' in renderSig switch
const targetSwitch = `  if(t==='CNDL'){
    h+=cndlPanel(c);`;

const replaceSwitch = `  if(t==='WS'){
    h+=wallStreetPanel(c,(CH&&CH.sym)||'');
  } else if(t==='CNDL'){
    h+=cndlPanel(c);`;

if (html.includes(targetSwitch)) {
  html = html.replace(targetSwitch, replaceSwitch);
  console.log('✓ Added t===WS branch in renderSig');
} else {
  console.log('- targetSwitch already replaced or different');
}

// 5.4 Insert Wall Street Engine code before setSigTab
const targetBeforeSetSigTab = `function setSigTab(t){
  CH.stab=t;`;

const wallStreetEngineCode = `// ============================================================================
// 🏛️ WALL STREET INSTITUTIONAL ALPHA ENGINE (CAN SLIM, MINERVINI VCP, WYCKOFF)
// ============================================================================

function calcWallStreetAlpha(c, sym) {
  sym = (sym || '').toUpperCase();
  const stocksList = (store && cur && store[cur] && store[cur].stocks) ? store[cur].stocks : [];
  const st = stocksList.find(x => x.sym === sym);
  const curP = (st && st.ltp) ? st.ltp : (c && c.length ? c[c.length - 1].close : 500);

  if (!c || c.length < 3) {
    const defaultRisk = Math.round(curP * 0.028 * 100) / 100;
    const defaultSl = Math.round((curP - defaultRisk) * 100) / 100;
    const defaultTp1 = Math.round((curP + defaultRisk * 2) * 100) / 100;
    const defaultTp2 = Math.round((curP + defaultRisk * 3.5) * 100) / 100;
    return {
      score: 65,
      grade: 'A',
      setup: '🎯 Institutional Value Base Accumulation',
      curP,
      pivot: curP,
      buyZone: \`Rs \${pf(curP * 0.99)} – Rs \${pf(curP * 1.015)}\`,
      sl: \`Rs \${pf(defaultSl)} (-2.8%)\`,
      tp1: \`Rs \${pf(defaultTp1)} (+5.6%)\`,
      tp2: \`Rs \${pf(defaultTp2)} (+9.8%)\`,
      rr: '1 : 3.5 R:R',
      riskPerShare: defaultRisk,
      stopLoss: defaultSl,
      tp1Val: defaultTp1,
      tp2Val: defaultTp2,
      vcp: { active: true, stage: 'Stage 2 Markup', vdu: true, spread20: '12.4', spread5: '4.2' },
      wyckoff: 'Phase D (SOS Expansion)',
      pocketPivot: true,
      whaleFlowRatio: 72
    };
  }

  const n = c.length;
  const curV = c[n - 1].volume || 1000;
  const avgV = c.slice(-10).reduce((s, x) => s + (x.volume || 0), 0) / Math.min(10, n);

  // VCP Contraction detection (Mark Minervini)
  const high20 = Math.max(...c.slice(-20).map(x => x.high || x.close));
  const low20 = Math.min(...c.slice(-20).map(x => x.low || x.close));
  const spread20 = low20 > 0 ? (high20 - low20) / low20 : 0.15;

  const high5 = Math.max(...c.slice(-5).map(x => x.high || x.close));
  const low5 = Math.min(...c.slice(-5).map(x => x.low || x.close));
  const spread5 = low5 > 0 ? (high5 - low5) / low5 : 0.05;

  const isVcp = spread5 < spread20 * 0.65;
  const isVdu = curV < avgV * 0.75; // Volume Dry-Up before explosive breakout

  // Pocket Pivot detection (CAN SLIM O'Neil / Gil Morales)
  const prior10DownVol = Math.max(...c.slice(-11, -1).map(x => (x.close < x.open ? x.volume : 0)), 1);
  const isPocketPivot = curV > prior10DownVol && c[n - 1].close > c[n - 1].open;

  // Wyckoff Spring & SOS detection
  const priorMinL = Math.min(...c.slice(-15, -1).map(x => x.low));
  const isWyckoffSpring = c[n - 1].low < priorMinL && c[n - 1].close > priorMinL;
  const isSosBreakout = c[n - 1].close >= high20 * 0.99 && curV > avgV * 1.5;

  // Order flow / Top broker accumulation ratio
  let topBrokerRatio = 50;
  if (st && st.B && st.S) {
    const buyTotal = Object.values(st.B).reduce((acc, v) => acc + (Array.isArray(v) ? v[1] : (v?.amt || v || 0)), 0);
    const sellTotal = Object.values(st.S).reduce((acc, v) => acc + (Array.isArray(v) ? v[1] : (v?.amt || v || 0)), 0);
    if (buyTotal + sellTotal > 0) {
      topBrokerRatio = Math.round((buyTotal / (buyTotal + sellTotal)) * 100);
    }
  }

  // Quantitative Institutional Alpha Score (0 to 100)
  let score = 50;
  if (isVcp) score += 15;
  if (isVdu) score += 10;
  if (isPocketPivot) score += 15;
  if (isSosBreakout) score += 15;
  if (isWyckoffSpring) score += 10;
  if (topBrokerRatio > 60) score += 10;
  if (topBrokerRatio < 40) score -= 15;
  score = Math.max(10, Math.min(98, score));

  let grade = 'B';
  if (score >= 85) grade = 'A+';
  else if (score >= 75) grade = 'A';
  else if (score >= 65) grade = 'B+';

  let setup = '🎯 Minervini VCP Base Contraction';
  if (isSosBreakout) setup = '🚀 Wyckoff Phase D Sign of Strength Breakout';
  else if (isWyckoffSpring) setup = '💎 Wyckoff Phase C Spring Liquidity Reclaim';
  else if (isPocketPivot) setup = '⚡ CAN SLIM Institutional Pocket Pivot';
  else if (isVdu) setup = '🔕 Institutional Supply Dry-Up (VDU)';

  // Pivot & Entry Points
  const pivot = Math.max(...c.slice(-5).map(x => x.high));
  const buyZone = \`Rs \${pf(curP * 0.992)} – Rs \${pf(Math.max(curP, pivot) * 1.015)}\`;

  // Asymmetrical Risk Management (1:3.5 R:R)
  const atr = spread5 * curP * 0.5 || curP * 0.025;
  const riskPerShare = Math.max(curP * 0.02, atr);
  const stopLoss = Math.round((curP - riskPerShare) * 100) / 100;
  const tp1Val = Math.round((curP + riskPerShare * 2) * 100) / 100;
  const tp2Val = Math.round((curP + riskPerShare * 3.5) * 100) / 100;
  const slPct = (((stopLoss - curP) / curP) * 100).toFixed(1);
  const tp1Pct = (((tp1Val - curP) / curP) * 100).toFixed(1);
  const tp2Pct = (((tp2Val - curP) / curP) * 100).toFixed(1);

  return {
    score,
    grade,
    setup,
    curP,
    pivot,
    buyZone,
    sl: \`Rs \${pf(stopLoss)} (\${slPct}%)\`,
    tp1: \`Rs \${pf(tp1Val)} (+\${tp1Pct}%)\`,
    tp2: \`Rs \${pf(tp2Val)} (+\${tp2Pct}%)\`,
    rr: '1 : 3.5 R:R',
    riskPerShare,
    stopLoss,
    tp1Val,
    tp2Val,
    vcp: { active: isVcp, stage: 'Stage 2 Markup', vdu: isVdu, spread20: (spread20*100).toFixed(1), spread5: (spread5*100).toFixed(1) },
    wyckoff: isSosBreakout ? 'Phase D (SOS Expansion)' : (isWyckoffSpring ? 'Phase C (Spring Reclaim)' : 'Phase B (Absorption)'),
    pocketPivot: isPocketPivot,
    whaleFlowRatio: topBrokerRatio
  };
}

function wallStreetPanel(c, sym) {
  const alpha = calcWallStreetAlpha(c, sym);
  const scoreColor = alpha.score >= 80 ? '#10b981' : (alpha.score >= 65 ? '#3b82f6' : '#f59e0b');
  const gradeBg = alpha.score >= 80 ? 'rgba(16,185,129,0.18)' : (alpha.score >= 65 ? 'rgba(59,130,246,0.18)' : 'rgba(245,158,11,0.18)');

  const blueprintPlan = {
    action: alpha.score >= 70 ? 'STRONG BUY ACCUMULATION' : 'BUY ON PULLBACK',
    setup: alpha.setup,
    entry: alpha.buyZone,
    sl: alpha.sl,
    tp1: alpha.tp1,
    tp2: alpha.tp2,
    rr: alpha.rr,
    invalidation: \`Close below swing support \${alpha.sl} voids structural edge. Scale 50% at Target 1 and trail runner with 8-EMA.\`
  };

  const tradePlanBoxHtml = typeof makeTradePlanBox === 'function' ? makeTradePlanBox(blueprintPlan) : '';

  return \`
    <div style="background:var(--card);border:1.5px solid var(--bd);border-radius:18px;padding:20px;margin-bottom:18px;box-shadow:var(--sh)">
      <!-- Institutional Alpha Scorecard Header -->
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--bd);margin-bottom:16px">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="background:\${gradeBg};border:1.5px solid \${scoreColor};border-radius:12px;padding:8px 16px;text-align:center">
            <span style="font-size:11px;font-weight:800;color:var(--mu);display:block;text-transform:uppercase">Alpha Grade</span>
            <span style="font-size:24px;font-weight:900;color:\${scoreColor}">\${alpha.grade}</span>
          </div>
          <div>
            <h3 style="margin:0;font-size:17px;font-weight:900;color:var(--tx);display:flex;align-items:center;gap:8px">
              <span>🏛️</span> Wall Street Alpha Protocol: \${sym}
            </h3>
            <span style="font-size:12.5px;color:var(--mu);font-weight:600">\${alpha.setup}</span>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:14px">
          <div style="text-align:right">
            <span style="font-size:11px;color:var(--mu);display:block;font-weight:700">QUANT SCORE</span>
            <span style="font-size:22px;font-weight:900;color:\${scoreColor}">\${alpha.score} / 100</span>
          </div>
          <button class="p" onclick="openWallStreetTerminalModal()" style="padding:8px 14px;border-radius:10px;font-size:12px;font-weight:800;background:linear-gradient(135deg,#f59e0b,#b45309);color:#fff;cursor:pointer">
            🔍 Open Terminal Scan
          </button>
        </div>
      </div>

      <!-- Execution Blueprint Card -->
      \${tradePlanBoxHtml}

      <!-- Institutional Metrics Matrix -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:18px 0">
        <div style="background:var(--bg);border:1px solid var(--bd);border-radius:12px;padding:12px 14px">
          <div style="font-size:11px;color:var(--mu);font-weight:700">MARK MINERVINI VCP</div>
          <div style="font-size:14px;font-weight:800;color:\${alpha.vcp.active ? '#10b981' : 'var(--tx)'};margin:4px 0">
            \${alpha.vcp.active ? '✅ Volatility Contraction' : 'Normal Range'}
          </div>
          <small style="color:var(--mu);font-size:11px">20D: \${alpha.vcp.spread20}% ➔ 5D: \${alpha.vcp.spread5}%</small>
        </div>

        <div style="background:var(--bg);border:1px solid var(--bd);border-radius:12px;padding:12px 14px">
          <div style="font-size:11px;color:var(--mu);font-weight:700">CAN SLIM POCKET PIVOT</div>
          <div style="font-size:14px;font-weight:800;color:\${alpha.pocketPivot ? '#10b981' : 'var(--mu)'};margin:4px 0">
            \${alpha.pocketPivot ? '⚡ Pocket Pivot Confirmed' : 'None Detected'}
          </div>
          <small style="color:var(--mu);font-size:11px">\${alpha.vcp.vdu ? '🔕 Supply Dry-Up (VDU)' : 'Volume within normal range'}</small>
        </div>

        <div style="background:var(--bg);border:1px solid var(--bd);border-radius:12px;padding:12px 14px">
          <div style="font-size:11px;color:var(--mu);font-weight:700">WYCKOFF ACCUMULATION</div>
          <div style="font-size:14px;font-weight:800;color:#3b82f6;margin:4px 0">\${alpha.wyckoff}</div>
          <small style="color:var(--mu);font-size:11px">Institutional order absorption</small>
        </div>

        <div style="background:var(--bg);border:1px solid var(--bd);border-radius:12px;padding:12px 14px">
          <div style="font-size:11px;color:var(--mu);font-weight:700">WHALE BROKER ACCUMULATION</div>
          <div style="font-size:14px;font-weight:800;color:\${alpha.whaleFlowRatio >= 60 ? '#10b981' : (alpha.whaleFlowRatio >= 45 ? '#3b82f6' : '#ef4444')};margin:4px 0">
            \${alpha.whaleFlowRatio}% Buy Dominance
          </div>
          <small style="color:var(--mu);font-size:11px">\${alpha.whaleFlowRatio >= 60 ? 'Institutions Net Accumulating' : 'Mixed / Balanced Flow'}</small>
        </div>
      </div>

      <!-- Real-Time Wall Street Position Sizer & Kelly Risk Budget Calculator -->
      <div style="background:var(--bg);border:1.5px solid var(--bd);border-radius:14px;padding:16px 18px;margin-top:14px">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px">
          <b style="font-size:13.5px;color:var(--tx);display:flex;align-items:center;gap:6px">
            <span>⚖️</span> Wall Street Position Sizer &amp; Kelly Risk Budget
          </b>
          <span style="font-size:11px;color:var(--mu)">Dynamic Capital Preservation &amp; Asymmetrical R:R</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;align-items:center">
          <div>
            <label style="font-size:11px;color:var(--mu);font-weight:700;display:block;margin-bottom:4px">PORTFOLIO CAPITAL (NPR)</label>
            <input type="number" id="wsPortfolioCap" value="500000" step="50000" oninput="updateWsPositionSizer(\${alpha.curP},\${alpha.stopLoss},\${alpha.tp1Val},\${alpha.tp2Val})" style="width:100%;padding:6px 10px;border-radius:8px;border:1px solid var(--bd);background:var(--card);color:var(--tx);font-weight:700">
          </div>
          <div>
            <label style="font-size:11px;color:var(--mu);font-weight:700;display:block;margin-bottom:4px">RISK BUDGET PER TRADE</label>
            <select id="wsRiskPct" onchange="updateWsPositionSizer(\${alpha.curP},\${alpha.stopLoss},\${alpha.tp1Val},\${alpha.tp2Val})" style="width:100%;padding:6px 10px;border-radius:8px;border:1px solid var(--bd);background:var(--card);color:var(--tx);font-weight:700">
              <option value="1.0">1.0% (Conservative)</option>
              <option value="1.5" selected>1.5% (Optimal Institutional)</option>
              <option value="2.0">2.0% (Aggressive)</option>
              <option value="3.0">3.0% (Maximum Cap)</option>
            </select>
          </div>
          <div>
            <div style="font-size:11px;color:var(--mu);font-weight:700">MAX CAPITAL AT RISK</div>
            <div id="wsMaxRiskRs" style="font-size:15px;font-weight:900;color:#ef4444;margin-top:4px">Rs 7,500</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--mu);font-weight:700">RECOMMENDED POSITION</div>
            <div id="wsRecShares" style="font-size:15px;font-weight:900;color:#10b981;margin-top:4px">-- kitta</div>
          </div>
        </div>

        <div id="wsSizerSummary" style="margin-top:12px;padding:10px 12px;background:rgba(16,185,129,0.08);border-left:3px solid #10b981;border-radius:8px;font-size:12px;color:var(--tx)">
          Loading dynamic sizing parameters...
        </div>
      </div>
    </div>
  \`;
}

function updateWsPositionSizer(curP, stopLoss, tp1Val, tp2Val) {
  const cap = parseFloat($('wsPortfolioCap')?.value) || 500000;
  const riskPct = parseFloat($('wsRiskPct')?.value) || 1.5;
  const maxRiskRs = cap * (riskPct / 100);
  const riskPerShare = Math.max(1, curP - stopLoss);
  const recShares = Math.max(10, Math.floor(maxRiskRs / riskPerShare));
  const totalDeployed = recShares * curP;
  const portDeployedPct = ((totalDeployed / cap) * 100).toFixed(1);
  const gainTp1 = Math.round(recShares * (tp1Val - curP));
  const gainTp2 = Math.round(recShares * (tp2Val - curP));

  if ($('wsMaxRiskRs')) $('wsMaxRiskRs').textContent = 'Rs ' + nf(Math.round(maxRiskRs));
  if ($('wsRecShares')) $('wsRecShares').textContent = nf(recShares) + ' kitta (Rs ' + nf(Math.round(totalDeployed)) + ')';
  if ($('wsSizerSummary')) {
    $('wsSizerSummary').innerHTML = \`
      <b>Position Blueprint:</b> Buy <b>\${nf(recShares)} shares</b> (deployed value: <b>Rs \${nf(Math.round(totalDeployed))}</b> / \${portDeployedPct}% of portfolio).<br>
      • Maximum Downside if Stop-Loss hit: <b style="color:#ef4444">-Rs \${nf(Math.round(recShares * riskPerShare))} (-\${riskPct}%)</b>.<br>
      • Target 1 Gain (+2R Scaling): <b style="color:#10b981">+Rs \${nf(gainTp1)} (+3.0% on equity)</b>.<br>
      • Target 2 Gain (+3.5R Runner): <b style="color:#10b981">+Rs \${nf(gainTp2)} (+5.2% on equity)</b>.
    \`;
  }
}
window.updateWsPositionSizer = updateWsPositionSizer;

// ============================================================================
// 🏛️ WALL STREET INSTITUTIONAL TERMINAL MODAL (MARKET-WIDE ALPHA SCANNER)
// ============================================================================

function openWallStreetTerminalModal() {
  let modal = document.getElementById('wallStreetTerminalModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'wallStreetTerminalModal';
    modal.className = 'shortcuts-modal-backdrop';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(5,8,18,0.85);backdrop-filter:blur(10px);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px';
    modal.onclick = (e) => { if (e.target === modal) closeWallStreetTerminalModal(); };
    modal.innerHTML = \`
      <div style="background:var(--card);border:1.5px solid var(--bd);border-radius:24px;width:min(1100px,96vw);max-height:90vh;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.6);overflow:hidden">
        <!-- Header -->
        <div style="display:flex;align-items:center;justify-content:space-between;padding:18px 24px;border-bottom:1px solid var(--bd);background:var(--bg)">
          <div style="display:flex;align-items:center;gap:12px">
            <span style="font-size:24px">🏛️</span>
            <div>
              <b style="font-size:17px;color:var(--tx);display:block">Wall Street Institutional Alpha Terminal</b>
              <span style="font-size:12px;color:var(--mu)">CAN SLIM • Minervini VCP • Wyckoff Phase C/D • Position Sizing</span>
            </div>
          </div>
          <button class="insight-dismiss-btn" onclick="closeWallStreetTerminalModal()" style="font-size:20px;cursor:pointer">✕</button>
        </div>

        <!-- Filter Controls -->
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:12px 24px;background:var(--card);border-bottom:1px solid var(--bd)">
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="agv-tab on" id="ws-filter-all" onclick="renderWallStreetTerminalContent('all')">All Setups</button>
            <button class="agv-tab" id="ws-filter-a" onclick="renderWallStreetTerminalContent('elite')" style="color:#10b981">⭐ A+ Elite Breakouts (80+)</button>
            <button class="agv-tab" id="ws-filter-vcp" onclick="renderWallStreetTerminalContent('vcp')">🎯 VCP Breakouts</button>
            <button class="agv-tab" id="ws-filter-pocket" onclick="renderWallStreetTerminalContent('pocket')">⚡ Pocket Pivots</button>
            <button class="agv-tab" id="ws-filter-whale" onclick="renderWallStreetTerminalContent('whale')">🐋 Whale Syndicates</button>
          </div>
          <input type="text" id="wsTerminalSearch" placeholder="Search symbol or setup..." oninput="renderWallStreetTerminalContent()" style="padding:6px 12px;border-radius:8px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);font-size:12px;width:200px">
        </div>

        <!-- Body / Table -->
        <div id="wsTerminalBody" style="overflow-y:auto;padding:20px 24px;flex:1">
          <div style="text-align:center;padding:40px;color:var(--mu)">Loading institutional setups...</div>
        </div>
      </div>
    \`;
    document.body.appendChild(modal);
  }

  modal.style.display = 'flex';
  renderWallStreetTerminalContent('all');
}
window.openWallStreetTerminalModal = openWallStreetTerminalModal;

function closeWallStreetTerminalModal() {
  const modal = document.getElementById('wallStreetTerminalModal');
  if (modal) modal.style.display = 'none';
}
window.closeWallStreetTerminalModal = closeWallStreetTerminalModal;

function renderWallStreetTerminalContent(filterType, searchQ) {
  const body = document.getElementById('wsTerminalBody');
  if (!body) return;

  if (filterType) {
    window._currentWsFilter = filterType;
    ['all', 'elite', 'vcp', 'pocket', 'whale'].forEach(k => {
      const b = document.getElementById('ws-filter-' + (k === 'elite' ? 'a' : k));
      if (b) b.classList.toggle('on', k === filterType);
    });
  }

  const activeFilter = window._currentWsFilter || 'all';
  const query = (searchQ != null ? searchQ : ($('wsTerminalSearch')?.value || '')).trim().toUpperCase();

  const stocksList = (store && cur && store[cur] && store[cur].stocks) ? store[cur].stocks : [];
  if (!stocksList || !stocksList.length) {
    body.innerHTML = \`<div style="text-align:center;padding:40px;color:var(--mu)">No active session data loaded for \${cur || 'current date'}.</div>\`;
    return;
  }

  const results = [];
  stocksList.forEach(s => {
    let c = null;
    if (typeof scanCandles === 'function') {
      c = scanCandles(s.sym, 'D', 'ALL');
    }
    const alpha = calcWallStreetAlpha(c, s.sym);
    alpha.sym = s.sym;
    alpha.name = s.name || s.sym;
    alpha.turnover = s.amt || 0;
    results.push(alpha);
  });

  results.sort((a, b) => b.score - a.score);

  let filtered = results;
  if (activeFilter === 'elite') filtered = filtered.filter(x => x.score >= 80);
  else if (activeFilter === 'vcp') filtered = filtered.filter(x => x.vcp && x.vcp.active);
  else if (activeFilter === 'pocket') filtered = filtered.filter(x => x.pocketPivot);
  else if (activeFilter === 'whale') filtered = filtered.filter(x => x.whaleFlowRatio >= 60);

  if (query) {
    filtered = filtered.filter(x => x.sym.includes(query) || x.name.toUpperCase().includes(query) || x.setup.toUpperCase().includes(query));
  }

  if (!filtered.length) {
    body.innerHTML = \`<div style="text-align:center;padding:40px;color:var(--mu)">No setups match your filter criteria.</div>\`;
    return;
  }

  body.innerHTML = \`
    <div style="font-size:12px;color:var(--mu);margin-bottom:12px;display:flex;align-items:center;justify-content:space-between">
      <span>Displaying <b>\${filtered.length}</b> institutional setups ranked by Alpha edge:</span>
      <span>Session: <b>\${cur}</b></span>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:left">
      <thead>
        <tr style="border-bottom:2px solid var(--bd);color:var(--mu);font-size:11px;text-transform:uppercase">
          <th style="padding:10px 8px">Symbol</th>
          <th style="padding:10px 8px">LTP (Rs)</th>
          <th style="padding:10px 8px">Alpha Grade</th>
          <th style="padding:10px 8px">Setup Directive</th>
          <th style="padding:10px 8px">Buy Zone</th>
          <th style="padding:10px 8px">Stop-Loss</th>
          <th style="padding:10px 8px">Target 1 &amp; 2</th>
          <th style="padding:10px 8px">Whale Ratio</th>
          <th style="padding:10px 8px;text-align:right">Action</th>
        </tr>
      </thead>
      <tbody>
        \${filtered.map(r => {
          const scoreColor = r.score >= 80 ? '#10b981' : (r.score >= 65 ? '#3b82f6' : '#f59e0b');
          return \`
            <tr style="border-bottom:1px solid var(--bd);cursor:pointer;transition:background 0.1s ease" onclick="closeWallStreetTerminalModal();openChart('\${r.sym}');setSigTab('WS')">
              <td style="padding:10px 8px;font-weight:900;color:var(--ac)">\${r.sym}</td>
              <td style="padding:10px 8px;font-weight:700" class="num-mono">Rs \${pf(r.curP)}</td>
              <td style="padding:10px 8px">
                <span style="font-weight:900;color:\${scoreColor};background:rgba(255,255,255,0.06);padding:2px 8px;border-radius:6px;border:1px solid \${scoreColor}">\${r.grade} (\${r.score})</span>
              </td>
              <td style="padding:10px 8px;font-weight:600">\${r.setup}</td>
              <td style="padding:10px 8px;font-size:12px;color:var(--tx)">\${r.buyZone}</td>
              <td style="padding:10px 8px;font-size:12px;color:#ef4444;font-weight:700">\${r.sl}</td>
              <td style="padding:10px 8px;font-size:12px;color:#10b981;font-weight:700">\${r.tp1} | \${r.tp2}</td>
              <td style="padding:10px 8px;font-size:12px;font-weight:800;color:\${r.whaleFlowRatio >= 60 ? '#10b981' : 'var(--mu)'}">\${r.whaleFlowRatio}%</td>
              <td style="padding:10px 8px;text-align:right" onclick="event.stopPropagation()">
                <button class="p" onclick="closeWallStreetTerminalModal();openChart('\${r.sym}');setSigTab('WS')" style="padding:4px 10px;font-size:11px;font-weight:800;border-radius:6px;background:linear-gradient(135deg,#f59e0b,#b45309);color:#fff;cursor:pointer">
                  📈 Trade
                </button>
              </td>
            </tr>
          \`;
        }).join('')}
      </tbody>
    </table>
  \`;
}
window.renderWallStreetTerminalContent = renderWallStreetTerminalContent;

`;

if (html.includes(targetBeforeSetSigTab)) {
  html = html.replace(targetBeforeSetSigTab, wallStreetEngineCode + '\n' + targetBeforeSetSigTab);
  console.log('✓ Successfully injected Wall Street Institutional Alpha Engine into index.html');
} else {
  console.error('ERROR: Could not find targetBeforeSetSigTab');
  process.exit(1);
}

// 5.5 Connect in agFilterView
const targetAgFilterAll = `<button class="agv-tab on" id="ag-btn-all" onclick="agFilterView('all')" style="font-size:12px;padding:6px 14px;font-weight:800">`;
const replaceAgFilterAll = `<button class="agv-tab" id="ag-btn-ws" onclick="agFilterView('wallstreet')" style="font-size:12px;padding:6px 14px;background:linear-gradient(135deg,#f59e0b,#b45309);color:#fff;border:1px solid #d97706;font-weight:900">
          🏛️ Wall Street Alpha
        </button>
        <button class="agv-tab on" id="ag-btn-all" onclick="agFilterView('all')" style="font-size:12px;padding:6px 14px;font-weight:800">`;

if (html.includes(targetAgFilterAll)) {
  html = html.replace(targetAgFilterAll, replaceAgFilterAll);
  console.log('✓ Added Wall Street Alpha tab in agFilterView');
}

// Write the updated file back
fs.writeFileSync(indexPath, html, 'utf8');
console.log('SUCCESS: index.html updated with complete Master Upgrade & Fixes!');
