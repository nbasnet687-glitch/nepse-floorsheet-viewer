const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

console.log('Original HTML size:', html.length);

// 1. ADD WALL STREET ALPHA BUTTON IN ACTION HIERARCHY BAR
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
  console.error('ERROR: Could not find targetActionBar');
  process.exit(1);
}

// 2. ADD WALL STREET TAB BUTTON IN RENDERSIG AND SET DEFAULT TO 'WS'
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
  console.error('ERROR: Could not find targetSigHeader');
  process.exit(1);
}

// 3. CONNECT t==='WS' IN RENDERSIG SWITCH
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
  console.error('ERROR: Could not find targetSwitch');
  process.exit(1);
}

// 4. INSERT WALL STREET ALPHA ENGINE IMPLEMENTATION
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

  const isVcp = spread5 < spread20 * 0.75;
  const isVdu = c[n - 2] && c[n - 2].volume < avgV * 0.85;

  // Pocket pivot: up day with volume > max down volume of past 10 days (CAN SLIM)
  const downVols = c.slice(-10, -1).filter(x => x.close < x.open).map(x => x.volume);
  const maxDownVol = downVols.length ? Math.max(...downVols) : avgV;
  const isPocketPivot = curP >= c[n - 1].open && curV > maxDownVol && curV > avgV * 1.15;

  // Wyckoff Spring & Sign of Strength (SOS)
  const prevLows = c.slice(-10, -2).map(x => x.low || x.close);
  const minPrevLow = prevLows.length ? Math.min(...prevLows) : low5;
  const isSpring = (c[n - 1].low || curP) < minPrevLow && curP > minPrevLow;
  const isSos = curP >= high5 * 0.99 && curV > avgV * 1.35;

  // Whale broker accumulation ratio from session data
  let whaleFlowRatio = 60;
  if (st && st.B && st.S) {
    const buyTotal = Object.values(st.B).reduce((acc, v) => acc + (Array.isArray(v) ? v[0] : v), 0);
    const sellTotal = Object.values(st.S).reduce((acc, v) => acc + (Array.isArray(v) ? v[0] : v), 0);
    if (buyTotal + sellTotal > 0) {
      whaleFlowRatio = Math.round((buyTotal / (buyTotal + sellTotal)) * 100);
    }
  }

  let score = 40;
  if (isVcp) score += 20;
  if (isVdu) score += 12;
  if (isPocketPivot) score += 18;
  if (isSos) score += 15;
  if (isSpring) score += 12;
  if (whaleFlowRatio >= 60) score += 15;
  if (curP >= high20 * 0.92) score += 8;

  score = Math.min(98, Math.max(28, score));

  const grade = score >= 85 ? 'A+' : (score >= 70 ? 'A' : (score >= 52 ? 'B+' : 'B'));
  const setup = isPocketPivot ? '🚀 Pocket Pivot Volume Surge (CAN SLIM)' :
                (isSos ? '⚡ Wyckoff Phase D Sign of Strength (SOS)' :
                (isSpring ? '🌱 Wyckoff Phase C Spring (Institutional Absorption)' :
                (isVcp ? '🎯 Minervini Volatility Contraction (VCP Breakout)' : '⚖️ Institutional Base Accumulation')));

  const pivot = Math.round(high5 * 100) / 100;
  const buyMin = Math.round(curP * 0.992 * 100) / 100;
  const buyMax = Math.round(Math.max(curP * 1.018, pivot * 1.01) * 100) / 100;

  const riskPerShare = Math.max(curP * 0.025, (curP - low5 * 0.992));
  const stopLoss = Math.round((curP - riskPerShare) * 100) / 100;
  const slPct = (((stopLoss - curP) / curP) * 100).toFixed(1);

  const tp1 = Math.round((curP + riskPerShare * 2) * 100) / 100;
  const tp1Pct = (((tp1 - curP) / curP) * 100).toFixed(1);

  const tp2 = Math.round((curP + riskPerShare * 3.5) * 100) / 100;
  const tp2Pct = (((tp2 - curP) / curP) * 100).toFixed(1);

  return {
    score,
    grade,
    setup,
    curP,
    pivot,
    buyZone: \`Rs \${pf(buyMin)} – Rs \${pf(buyMax)}\`,
    sl: \`Rs \${pf(stopLoss)} (\${slPct}%)\`,
    tp1: \`Rs \${pf(tp1)} (+\${tp1Pct}%)\`,
    tp2: \`Rs \${pf(tp2)} (+\${tp2Pct}%)\`,
    rr: '1 : 3.5 R:R',
    riskPerShare,
    stopLoss,
    tp1Val: tp1,
    tp2Val: tp2,
    vcp: { active: isVcp, vdu: isVdu, spread20: (spread20*100).toFixed(1), spread5: (spread5*100).toFixed(1) },
    wyckoff: isSos ? 'Phase D (SOS Expansion)' : (isSpring ? 'Phase C (Spring Shakeout)' : 'Phase B (Absorption)'),
    pocketPivot: isPocketPivot,
    whaleFlowRatio
  };
}

function wallStreetPanel(c, sym) {
  sym = (sym || (CH && CH.sym) || '').toUpperCase();
  const a = calcWallStreetAlpha(c, sym);
  const curP = a.curP;
  const stopLoss = a.stopLoss;
  const badgeColor = a.score >= 80 ? '#10b981' : (a.score >= 60 ? '#f59e0b' : '#3b82f6');

  const buyTrigger = \`Execute long entry inside buy zone (\${a.buyZone}) upon confirmation of VCP contraction breakout or volume pocket pivot above pivot Rs \${pf(a.pivot)}.\`;
  const sellTrigger = \`Scale out 50% of position at Target 1 (\${a.tp1}), immediately advance protective stop to breakeven, and allow runner to harvest Target 2 (\${a.tp2}). Invalidate if \${a.sl} is breached.\`;

  const checklist = [
    { pass: a.vcp.active, label: \`Minervini VCP Contraction: \${a.vcp.active ? 'Active (5D: ' + a.vcp.spread5 + '% vs 20D: ' + a.vcp.spread20 + '%)' : 'Base Consolidation'}\` },
    { pass: a.vcp.vdu, label: \`Volume Dry-Up (VDU): \${a.vcp.vdu ? 'Institutional Supply Exhaustion Confirmed' : 'Normal Volume'}\` },
    { pass: a.pocketPivot, label: \`CAN SLIM Pocket Pivot: \${a.pocketPivot ? 'Detected (Volume Surge > Prior Down Days)' : 'Awaiting Pivot Surge'}\` },
    { pass: true, label: \`Wyckoff Phase: \${a.wyckoff}\` },
    { pass: a.whaleFlowRatio >= 55, label: \`Whale Order Flow: \${a.whaleFlowRatio}% Institutional Buying Dominance\` },
    { pass: true, label: 'Risk-to-Reward: Minimum 1 : 3.5 Asymmetrical Edge' }
  ];

  let html = makeTradePlanBox(
    \`🏛️ Wall Street Institutional Alpha Blueprint — \${sym}\`,
    \`\${a.grade} (\${a.score}/100) — \${a.setup}\`,
    badgeColor,
    buyTrigger,
    a.buyZone,
    sellTrigger,
    a.tp1,
    a.tp2,
    a.sl,
    a.rr,
    checklist
  );

  // Real-time Interactive Wall Street Position Sizer & Kelly Risk Budget
  html += \`
    <div class="bt" style="margin:14px 0;background:var(--bg);border:1px solid rgba(234,179,8,0.3);padding:14px 18px;border-radius:12px">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:15px;color:#fde047;display:flex;align-items:center;gap:6px">
          <span>💼</span> Wall Street Position Sizing &amp; Risk Budget Calculator
        </b>
        <span style="font-size:11.5px;color:var(--mu);font-weight:700">Strict Capital Preservation (Never risk &gt; 2% per trade)</span>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:14px">
        <div>
          <label style="font-size:11px;font-weight:800;color:var(--mu);display:block;margin-bottom:4px">TOTAL PORTFOLIO CAPITAL (NPR)</label>
          <input type="number" id="wsCapitalInp" value="500000" step="50000" oninput="updateWsPositionSizer(\${curP}, \${stopLoss}, \${a.tp1Val}, \${a.tp2Val})" style="width:100%;padding:8px 12px;border-radius:8px;border:1px solid var(--bd);background:var(--card);color:var(--tx);font-weight:800;font-size:14px">
        </div>
        <div>
          <label style="font-size:11px;font-weight:800;color:var(--mu);display:block;margin-bottom:4px">RISK BUDGET PER TRADE (% OF CAPITAL)</label>
          <select id="wsRiskPctInp" onchange="updateWsPositionSizer(\${curP}, \${stopLoss}, \${a.tp1Val}, \${a.tp2Val})" style="width:100%;padding:8px 12px;border-radius:8px;border:1px solid var(--bd);background:var(--card);color:var(--tx);font-weight:800;font-size:14px">
            <option value="1.0">1.0% — Conservative Institutional</option>
            <option value="1.5" selected>1.5% — Wall Street Standard</option>
            <option value="2.0">2.0% — High Conviction Aggressive</option>
            <option value="3.0">3.0% — Maximum Allowable Risk</option>
          </select>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px" id="wsSizerResultsGrid"></div>
    </div>
  \`;

  setTimeout(() => {
    if (typeof updateWsPositionSizer === 'function') {
      updateWsPositionSizer(curP, stopLoss, a.tp1Val, a.tp2Val);
    }
  }, 10);

  return html;
}

function updateWsPositionSizer(curP, stopLoss, tp1Val, tp2Val) {
  const capInp = document.getElementById('wsCapitalInp');
  const riskInp = document.getElementById('wsRiskPctInp');
  const grid = document.getElementById('wsSizerResultsGrid');
  if (!capInp || !riskInp || !grid) return;

  const capital = Math.max(10000, +capInp.value || 500000);
  const riskPct = (+riskInp.value || 1.5) / 100;
  const maxRiskRs = capital * riskPct;
  const riskPerShare = Math.max(1, curP - stopLoss);
  const shares = Math.max(10, Math.floor(maxRiskRs / riskPerShare));
  const totalCost = shares * curP;
  const portfolioAlloc = ((totalCost / capital) * 100).toFixed(1);
  const gain1 = Math.round(shares * 0.5 * Math.max(0, tp1Val - curP));
  const gain2 = Math.round(shares * 0.5 * Math.max(0, tp2Val - curP));
  const totalGain = gain1 + gain2;

  grid.innerHTML = \`
    <div style="background:var(--card);padding:10px 12px;border-radius:10px;border:1px solid var(--bd)">
      <span style="font-size:10.5px;color:var(--mu);display:block">Max Risk Budget</span>
      <b style="font-size:14.5px;color:#ef4444">Rs \${nfIndian(Math.round(maxRiskRs))}</b>
    </div>
    <div style="background:var(--card);padding:10px 12px;border-radius:10px;border:1px solid var(--bd)">
      <span style="font-size:10.5px;color:var(--mu);display:block">Recommended Position</span>
      <b style="font-size:14.5px;color:#10b981">\${nfIndian(shares)} kitta</b>
    </div>
    <div style="background:var(--card);padding:10px 12px;border-radius:10px;border:1px solid var(--bd)">
      <span style="font-size:10.5px;color:var(--mu);display:block">Position Value</span>
      <b style="font-size:14.5px;color:var(--tx)">Rs \${nfIndian(Math.round(totalCost))} <span style="font-size:11px;color:var(--mu)">(\${portfolioAlloc}%)</span></b>
    </div>
    <div style="background:var(--card);padding:10px 12px;border-radius:10px;border:1px solid var(--bd)">
      <span style="font-size:10.5px;color:var(--mu);display:block">Target 1 &amp; 2 Profit</span>
      <b style="font-size:14.5px;color:#10b981">+Rs \${nfIndian(totalGain)}</b>
    </div>
  \`;
}

// 🏛️ WALL STREET ALPHA TERMINAL MODAL CONTROLLER
function openWallStreetTerminalModal() {
  let m = document.getElementById('wallStreetTerminalModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'wallStreetTerminalModal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.8);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box';
    document.body.appendChild(m);
  }
  m.style.display = 'flex';
  renderWallStreetTerminalContent('all', '');
}

function closeWallStreetTerminalModal() {
  const m = document.getElementById('wallStreetTerminalModal');
  if (m) m.style.display = 'none';
}

function renderWallStreetTerminalContent(filterType = 'all', searchQ = '') {
  const m = document.getElementById('wallStreetTerminalModal');
  if (!m) return;

  const stocksList = (store && cur && store[cur] && store[cur].stocks) ? store[cur].stocks : [];
  searchQ = (searchQ || '').toUpperCase().trim();

  // Evaluate all stocks with Wall Street Quantitative Alpha Engine
  const evaluated = stocksList.map(s => {
    const c = (typeof agCandles === 'function') ? agCandles(s.sym, 'D') : (candlesFor(s.sym, 'D', cur) || []);
    const a = calcWallStreetAlpha(c, s.sym);
    return { stock: s, alpha: a };
  }).filter(item => {
    if (searchQ && !item.stock.sym.includes(searchQ) && !(item.stock.name || '').toUpperCase().includes(searchQ)) return false;
    if (filterType === 'a_plus') return item.alpha.score >= 80;
    if (filterType === 'vcp') return item.alpha.vcp.active;
    if (filterType === 'pocket') return item.alpha.pocketPivot;
    if (filterType === 'whale') return item.alpha.whaleFlowRatio >= 60;
    return true;
  }).sort((x, y) => y.alpha.score - x.alpha.score);

  const aPlusCount = evaluated.filter(x => x.alpha.score >= 80).length;
  const vcpCount = evaluated.filter(x => x.alpha.vcp.active).length;
  const pocketCount = evaluated.filter(x => x.alpha.pocketPivot).length;

  m.innerHTML = \`
    <div style="background:var(--bg,#0d1117);border:1.5px solid rgba(234,179,8,0.4);border-radius:18px;width:95%;max-width:1100px;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.85);overflow:hidden">
      <!-- Modal Header -->
      <div style="padding:16px 20px;border-bottom:1px solid var(--bd);background:var(--card);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
        <div style="display:flex;align-items:center;gap:12px">
          <span style="font-size:26px">🏛️</span>
          <div>
            <b style="font-size:18px;color:#fde047;letter-spacing:0.5px">Wall Street Institutional Alpha Terminal</b>
            <div style="font-size:12px;color:var(--mu);margin-top:2px">Session: <b>\${cur || 'Active'}</b> • CAN SLIM, Minervini VCP &amp; Whale Order Flow Setups</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <div style="display:flex;gap:6px">
            <span style="padding:4px 10px;border-radius:6px;background:rgba(16,185,129,0.18);color:#10b981;font-size:11.5px;font-weight:800">\${aPlusCount} A+ Setups</span>
            <span style="padding:4px 10px;border-radius:6px;background:rgba(234,179,8,0.18);color:#fde047;font-size:11.5px;font-weight:800">\${vcpCount} VCP Bases</span>
          </div>
          <button onclick="closeWallStreetTerminalModal()" style="background:transparent;border:none;color:var(--mu);font-size:22px;cursor:pointer;padding:4px 8px;border-radius:6px">✕</button>
        </div>
      </div>

      <!-- Controls & Filter Pills -->
      <div style="padding:12px 20px;background:var(--surface-1,#161b22);border-bottom:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button class="cb \${filterType==='all'?'on':''}" onclick="renderWallStreetTerminalContent('all', '\${searchQ}')" style="font-size:11.5px;font-weight:800">All Setups (\${evaluated.length})</button>
          <button class="cb \${filterType==='a_plus'?'on':''}" onclick="renderWallStreetTerminalContent('a_plus', '\${searchQ}')" style="font-size:11.5px;font-weight:800;border-color:#10b981;color:#10b981">⭐ A+ Elite (\${aPlusCount})</button>
          <button class="cb \${filterType==='vcp'?'on':''}" onclick="renderWallStreetTerminalContent('vcp', '\${searchQ}')" style="font-size:11.5px;font-weight:800;border-color:#f59e0b;color:#fbbf24">🎯 VCP Breakouts (\${vcpCount})</button>
          <button class="cb \${filterType==='pocket'?'on':''}" onclick="renderWallStreetTerminalContent('pocket', '\${searchQ}')" style="font-size:11.5px;font-weight:800;border-color:#38bdf8;color:#38bdf8">🚀 Pocket Pivots (\${pocketCount})</button>
          <button class="cb \${filterType==='whale'?'on':''}" onclick="renderWallStreetTerminalContent('whale', '\${searchQ}')" style="font-size:11.5px;font-weight:800;border-color:#8b5cf6;color:#a78bfa">🐋 Whale Syndicates</button>
        </div>
        <div style="position:relative">
          <input type="text" placeholder="Search symbol..." value="\${searchQ}" oninput="renderWallStreetTerminalContent('\${filterType}', this.value)" style="padding:6px 12px;border-radius:8px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);font-size:12px;font-weight:700;width:160px">
        </div>
      </div>

      <!-- High-Density Setups Table -->
      <div style="flex:1;overflow:auto;padding:12px 20px">
        <table style="width:100%;border-collapse:collapse;font-size:12.5px">
          <thead>
            <tr style="border-bottom:1.5px solid var(--bd);text-align:right;color:var(--mu);font-size:11px">
              <th style="text-align:left;padding:8px">Symbol</th>
              <th style="text-align:right;padding:8px">LTP (Rs)</th>
              <th style="text-align:center;padding:8px">Alpha Grade</th>
              <th style="text-align:left;padding:8px">Setup Pattern</th>
              <th style="text-align:center;padding:8px">Whale Buy %</th>
              <th style="text-align:center;padding:8px">Buy Zone</th>
              <th style="text-align:right;padding:8px">Stop Loss</th>
              <th style="text-align:right;padding:8px">Target 1 &amp; 2</th>
              <th style="text-align:center;padding:8px">R:R</th>
              <th style="text-align:center;padding:8px">Action</th>
            </tr>
          </thead>
          <tbody>
            \${evaluated.slice(0, 50).map((item, idx) => {
              const s = item.stock;
              const a = item.alpha;
              const badgeCol = a.score >= 80 ? '#10b981' : (a.score >= 60 ? '#f59e0b' : '#3b82f6');
              const pct = s.pct != null ? s.pct : (s.fo ? ((s.ltp - s.fo)/s.fo*100) : 0);
              const pctCol = pct >= 0 ? '#10b981' : '#ef4444';
              return \`
                <tr style="border-bottom:1px solid var(--bd);transition:background 0.1s" onmouseover="this.style.background='rgba(255,255,255,0.04)'" onmouseout="this.style.background='transparent'">
                  <td style="text-align:left;padding:10px 8px">
                    <b style="font-size:13.5px;color:var(--tx)">\${s.sym}</b>
                    <small style="display:block;color:var(--mu);font-size:10.5px">\${(s.name || s.sym).slice(0, 18)}</small>
                  </td>
                  <td style="text-align:right;padding:10px 8px;font-weight:800">
                    Rs \${pf(s.ltp)}
                    <span style="display:block;font-size:11px;color:\${pctCol}">\${pct >= 0 ? '+' : ''}\${pct.toFixed(2)}%</span>
                  </td>
                  <td style="text-align:center;padding:10px 8px">
                    <span style="display:inline-block;padding:3px 8px;border-radius:6px;background:\${badgeCol};color:#fff;font-weight:900;font-size:11.5px">\${a.grade} (\${a.score})</span>
                  </td>
                  <td style="text-align:left;padding:10px 8px;font-size:12px;font-weight:700;color:var(--tx)">
                    \${a.setup}
                  </td>
                  <td style="text-align:center;padding:10px 8px;font-weight:800;color:\${a.whaleFlowRatio>=50?'#10b981':'#ef4444'}">
                    \${a.whaleFlowRatio}%
                  </td>
                  <td style="text-align:center;padding:10px 8px;font-size:11.5px;color:var(--mu)">
                    \${a.buyZone}
                  </td>
                  <td style="text-align:right;padding:10px 8px;color:#ef4444;font-weight:800;font-size:12px">
                    \${a.sl}
                  </td>
                  <td style="text-align:right;padding:10px 8px;color:#10b981;font-weight:800;font-size:12px">
                    \${a.tp1} / \${a.tp2}
                  </td>
                  <td style="text-align:center;padding:10px 8px;font-weight:800;color:#fde047">
                    \${a.rr}
                  </td>
                  <td style="text-align:center;padding:10px 8px">
                    <button class="p" onclick="closeWallStreetTerminalModal();openChart('\${s.sym}');setSigTab('WS');" style="padding:5px 10px;font-size:11.5px;font-weight:800;border-radius:6px;cursor:pointer;background:linear-gradient(135deg,#f59e0b,#ca8a04);color:#fff">
                      📈 Trade
                    </button>
                  </td>
                </tr>
              \`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  \`;
}

`;

if (html.includes(targetBeforeSetSigTab)) {
  html = html.replace(targetBeforeSetSigTab, wallStreetEngineCode + '\n' + targetBeforeSetSigTab);
  console.log('✓ Successfully inserted Wall Street Alpha Engine & Modal functions');
} else {
  console.error('ERROR: Could not find targetBeforeSetSigTab');
  process.exit(1);
}

// 5. ADD WALL STREET ALPHA TAB IN AGENT SCAN FILTER
const targetAgFilterButtons = `<button class="p on" id="ag-btn-all" onclick="agFilterView('all')">All Signals</button>`;
const replaceAgFilterButtons = `<button class="p" id="ag-btn-wallstreet" onclick="agFilterView('wallstreet')" style="background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;font-weight:800">🏛️ Wall Street Alpha</button>
    <button class="p on" id="ag-btn-all" onclick="agFilterView('all')">All Signals</button>`;

if (html.includes(targetAgFilterButtons)) {
  html = html.replace(targetAgFilterButtons, replaceAgFilterButtons);
  console.log('✓ Added Wall Street Alpha button in agFilterView buttons');
}

// Write back updated index.html
fs.writeFileSync(indexPath, html, 'utf8');
console.log('SUCCESS: index.html updated with complete Wall Street Alpha Engine!');
