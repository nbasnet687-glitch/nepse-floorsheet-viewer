const fs = require('fs');
const path = 'C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html';

console.log('Reading ' + path + '...');
let html = fs.readFileSync(path, 'utf8');

// 1. ADD `toggleChartSignal` FUNCTION
const targetGlobalFuncs = 'window.calcSupplyDemandZones = calcSupplyDemandZones;';
const toggleFuncCode = `window.calcSupplyDemandZones = calcSupplyDemandZones;

function toggleChartSignal(k) {
  if (!CH.sig) CH.sig = {};
  CH.sig[k] = !CH.sig[k];
  draw();
  if (typeof renderSigPopover === 'function') renderSigPopover();
  if (typeof ui === 'function') ui();
}
window.toggleChartSignal = toggleChartSignal;
`;

if (html.includes(targetGlobalFuncs) && !html.includes('function toggleChartSignal')) {
  html = html.replace(targetGlobalFuncs, toggleFuncCode);
  console.log('Added toggleChartSignal function.');
}

// 2. DEFAULT CH.sig TO ALL OFF (0) FOR A CLEAN INITIAL CHART
const oldInit = `CH={sym,tf:defaultTf,date:defaultDate,ov:{sma:[20]},pn:{rsi:[14]},sig:{inst:1,buysell:1,pat:0,quad:1,sr:1,wy:0,ict:0,smc:0,ctr:0,cndl:1,pa:1,orderflow:1,mktprof:1,dow:1,vsa:1,elliott:1,snd:1},compactMarkers:true,type:'candle',log:false,tool:'',pend:null,ipo:false,key:'',shapes:(SHP[sym]=SHP[sym]||[]),run:false,rng:'ALL',from:'',to:''};`;
const cleanInit = `CH={sym,tf:defaultTf,date:defaultDate,ov:{sma:[20]},pn:{rsi:[14]},sig:{inst:0,buysell:0,pat:0,quad:0,sr:0,wy:0,ict:0,smc:0,ctr:0,cndl:0,pa:0,orderflow:0,mktprof:0,dow:0,vsa:0,elliott:0,snd:0},compactMarkers:true,type:'candle',log:false,tool:'',pend:null,ipo:false,key:'',shapes:(SHP[sym]=SHP[sym]||[]),run:false,rng:'ALL',from:'',to:''};`;

if (html.includes(oldInit)) {
  html = html.replace(oldInit, cleanInit);
  console.log('Updated CH.sig to default to clean/unselected (0).');
} else {
  console.warn('Could not find oldInit');
}

// Also check preset 'smc'
const oldPresetSmc = `CH.sig = { inst: 1, buysell: 1, ict: 1, smc: 1, sr: 1, quad: 1, wy: 0, pat: 0, ctr: 0 };`;
const newPresetSmc = `CH.sig = { inst: 1, buysell: 1, ict: 1, smc: 1, sr: 1, quad: 1, wy: 0, pat: 0, ctr: 0, cndl: 0, pa: 0, orderflow: 0, mktprof: 0, dow: 0, vsa: 0, elliott: 0, snd: 0 };`;
if (html.includes(oldPresetSmc)) {
  html = html.replace(oldPresetSmc, newPresetSmc);
  console.log('Updated smc preset.');
}

// 3. UPDATE ui() TOOLBAR: Make sure clicking options toggles cleanly with active styling and add btnSigMenu button
const oldUiSg = `  const sg=[
    ['inst','🏛️ Inst Flow'],
    ['buysell','📊 Buy/Sell Delta'],
    ['cndl','🕯️ Candlestick'],
    ['pa','⚡ Price Action'],
    ['orderflow','🌊 Order Flow'],
    ['mktprof','🏛️ Market Profile'],
    ['dow','📈 Dow Theory'],
    ['vsa','📊 VSA'],
    ['elliott','🌊 Elliott Wave'],
    ['snd','🎯 Supply/Demand'],
    ['quad','🏛️ Quad'],
    ['wy','🧭 Wyckoff'],
    ['ict','⚡ ICT'],
    ['smc','🏛 SMC'],
    ['ctr','📊 CTR'],
    ['sr','🧱 S/R Levels']
  ].map(([k,l])=>\`<label class="chk" style="\${k==='inst'?'color:#10b981;font-weight:800':(k==='buysell'?'color:#38bdf8;font-weight:800':'')}"><input type="checkbox" \${CH.sig && CH.sig[k]?'checked':''} onchange="if(!CH.sig)CH.sig={};CH.sig.\${k}=this.checked;draw()">\${l}</label>\`).join('');`;

const newUiSg = `  const activeSigCount = Object.keys(CH.sig || {}).filter(k => CH.sig[k]).length;
  const sigBtn = \`<button id="btnSigMenu" class="tv-btn \${activeSigCount>0?'on':''}" onclick="toggleSigMenu(event)" title="Open Signals & Overlays Menu" style="font-weight:800;border-radius:8px;\${activeSigCount>0?'background:linear-gradient(135deg,#3b82f6,#8b5cf6);color:#fff':''}">⚡ Overlays (\${activeSigCount}) ▾</button>\`;
  const sg=sigBtn + [
    ['cndl','🕯️ Candlestick'],
    ['pa','⚡ Price Action'],
    ['orderflow','🌊 Order Flow'],
    ['mktprof','🏛️ Market Profile'],
    ['dow','📈 Dow Theory'],
    ['vsa','📊 VSA'],
    ['elliott','🌊 Elliott Wave'],
    ['snd','🎯 Supply/Demand'],
    ['inst','🏛️ Inst Flow'],
    ['buysell','📊 Buy/Sell Delta'],
    ['quad','🏛️ Quad'],
    ['wy','🧭 Wyckoff'],
    ['ict','⚡ ICT'],
    ['smc','🏛 SMC'],
    ['ctr','📊 CTR'],
    ['sr','🧱 S/R Levels']
  ].map(([k,l])=>\`<label class="chk" style="cursor:pointer;padding:2px 6px;border-radius:6px;\${CH.sig && CH.sig[k]?'background:rgba(59,130,246,0.18);font-weight:800;color:var(--tx)':''};\${k==='inst'&&CH.sig&&CH.sig[k]?'color:#10b981':''};\${k==='buysell'&&CH.sig&&CH.sig[k]?'color:#38bdf8':''}"><input type="checkbox" \${CH.sig && CH.sig[k]?'checked':''} onchange="toggleChartSignal('\${k}')">\${l}</label>\`).join('');`;

if (html.includes(oldUiSg)) {
  html = html.replace(oldUiSg, newUiSg);
  console.log('Updated ui() toolbar with btnSigMenu and active toggle labels.');
} else {
  console.warn('Could not find oldUiSg in ui()');
}

// 4. UPDATE renderBar() in index.html to ONLY show active options in sbar
const targetRenderBarBlock = `  const cndlRes = calcCandlestickPatterns(c);
  const paRes = calcPriceActionStructure(c);
  const mpRes = calcMarketProfileAMT(c);
  const dowRes = calcDowTheory(c);
  const vsaRes = calcVSAIndicators(c);
  const ewRes = calcElliottWave(c);
  const sndRes = calcSupplyDemandZones(c);

  const cndlHtml = '<b>🕯️ Candle:</b> ' + (cndlRes.latestPattern ? cndlRes.latestPattern.text : 'Normal');
  const paHtml = '<b>⚡ PA:</b> ' + paRes.currentStructure;
  const mpHtml = '<b>🏛️ AMT:</b> POC ' + (mpRes.poc ? pf(mpRes.poc) : '–') + ' | VAH ' + (mpRes.vah ? pf(mpRes.vah) : '–');
  const dowHtml = '<b>📈 Dow:</b> ' + dowRes.trend;
  const vsaHtml = '<b>📊 VSA:</b> ' + (vsaRes.latestVsa ? vsaRes.latestVsa.text : 'Balanced');
  const ewHtml = '<b>🌊 Elliott:</b> ' + ewRes.currentWave + ' (' + ewRes.phase + ')';
  const sndHtml = '<b>🎯 S/D:</b> ' + (sndRes.activeDemand ? ('Demand ' + pf(sndRes.activeDemand.proximal)) : (sndRes.activeSupply ? ('Supply ' + pf(sndRes.activeSupply.proximal)) : 'Balanced'));

  $('sbar').innerHTML=\`<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">
    <div class="bt sbc" onclick="setSigTab('Q')" title="Show Unified Quad Confluence details" style="border-color:#8b5cf6">\${q}</div>
    <div class="bt sbc" style="border-color:#10b981">\${cndlHtml}</div>
    <div class="bt sbc" style="border-color:#f59e0b">\${paHtml}</div>
    <div class="bt sbc" style="border-color:#3b82f6">\${mpHtml}</div>
    <div class="bt sbc" style="border-color:#ec4899">\${dowHtml}</div>
    <div class="bt sbc" style="border-color:#10b981">\${vsaHtml}</div>
    <div class="bt sbc" style="border-color:#8b5cf6">\${ewHtml}</div>
    <div class="bt sbc" style="border-color:#06b6d4">\${sndHtml}</div>
    <div class="bt sbc" onclick="setSigTab('W')" title="Show Wyckoff details">\${w}</div>
    <div class="bt sbc" onclick="setSigTab('I')" title="Show ICT details">\${i}</div>
    <div class="bt sbc" onclick="setSigTab('M')" title="Show SMC details">\${smcLine()}</div>
    <div class="bt sbc" onclick="setSigTab('CTR')" title="Show CTR details" style="border-color:#facc15">\${ctrHtml}</div>
    <div class="bt sbc" onclick="setSigTab('SR')" title="Show S/R details" style="border-color:#10b981">\${srHtml}</div>
    \${(() => {
      const flow = calcBuySellAndInstitutional((CH&&CH.sym)||'', c, (CH&&CH.tf)||'D', (CH&&CH.date)||'ALL');
      const latestBar = flow && flow.length ? flow[flow.length - 1] : null;
      if (!latestBar) return '';
      const bPct = latestBar.volume > 0 ? Math.round((latestBar.buyVol / latestBar.volume) * 100) : 50;
      const instTxt = latestBar.instNet >= 0 
        ? \`<span style="color:#10b981;font-weight:800">🟢 Inst Inflow +\${nf(latestBar.instNet)}</span>\` 
        : \`<span style="color:#ef4444;font-weight:800">🔴 Inst Outflow -\${nf(Math.abs(latestBar.instNet))}</span>\`;
      return \`<div class="bt sbc" onclick="setSigTab('FLOW')" title="Show Institutional Buy/Sell & Order Flow Matrix" style="border-color:#10b981;cursor:pointer">
        <b>🏛️ Inst Flow:</b> \${instTxt} | <b>📊 Buy/Sell:</b> <span style="color:#10b981;font-weight:700">\${bPct}% Buy</span> / <span style="color:#ef4444;font-weight:700">\${100-bPct}% Sell</span>
      </div>\`;
    })()}
  </div>\`;`;

const newRenderBarBlock = `  const activeSigs = [];

  // Candlestick Patterns (Shows ONLY when clicked/active)
  if (CH.sig && CH.sig.cndl) {
    const cndlRes = calcCandlestickPatterns(c);
    const cndlHtml = '<b>🕯️ Candle:</b> ' + (cndlRes.latestPattern ? cndlRes.latestPattern.text : 'Normal');
    activeSigs.push(\`<div class="bt sbc" style="border-color:#10b981;cursor:pointer" onclick="toggleChartSignal('cndl')" title="Click to hide Candlestick patterns">\${cndlHtml} <span style="font-size:10px;margin-left:4px;color:var(--mu)">✕</span></div>\`);
  }

  // Price Action (Shows ONLY when clicked/active)
  if (CH.sig && CH.sig.pa) {
    const paRes = calcPriceActionStructure(c);
    const paHtml = '<b>⚡ PA:</b> ' + paRes.currentStructure;
    activeSigs.push(\`<div class="bt sbc" style="border-color:#f59e0b;cursor:pointer" onclick="toggleChartSignal('pa')" title="Click to hide Price Action">\${paHtml} <span style="font-size:10px;margin-left:4px;color:var(--mu)">✕</span></div>\`);
  }

  // Order Flow / Footprint (Shows ONLY when clicked/active)
  if (CH.sig && CH.sig.orderflow) {
    const ofRes = calcOrderFlowFootprint(c, CH.sym, CH.tf, CH.date);
    const ofHtml = '<b>🌊 Order Flow:</b> Delta ' + (ofRes.latestDelta >= 0 ? '+' : '') + nf(ofRes.latestDelta) + ' (' + ofRes.cvdBias.toUpperCase() + ')';
    activeSigs.push(\`<div class="bt sbc" style="border-color:#06b6d4;cursor:pointer" onclick="toggleChartSignal('orderflow')" title="Click to hide Order Flow">\${ofHtml} <span style="font-size:10px;margin-left:4px;color:var(--mu)">✕</span></div>\`);
  }

  // Market Profile / AMT (Shows ONLY when clicked/active)
  if (CH.sig && CH.sig.mktprof) {
    const mpRes = calcMarketProfileAMT(c);
    const mpHtml = '<b>🏛️ AMT:</b> POC ' + (mpRes.poc ? pf(mpRes.poc) : '–') + ' | VAH ' + (mpRes.vah ? pf(mpRes.vah) : '–');
    activeSigs.push(\`<div class="bt sbc" style="border-color:#3b82f6;cursor:pointer" onclick="toggleChartSignal('mktprof')" title="Click to hide Market Profile">\${mpHtml} <span style="font-size:10px;margin-left:4px;color:var(--mu)">✕</span></div>\`);
  }

  // Dow Theory (Shows ONLY when clicked/active)
  if (CH.sig && CH.sig.dow) {
    const dowRes = calcDowTheory(c);
    const dowHtml = '<b>📈 Dow:</b> ' + dowRes.trend;
    activeSigs.push(\`<div class="bt sbc" style="border-color:#ec4899;cursor:pointer" onclick="toggleChartSignal('dow')" title="Click to hide Dow Theory">\${dowHtml} <span style="font-size:10px;margin-left:4px;color:var(--mu)">✕</span></div>\`);
  }

  // Volume Spread Analysis (Shows ONLY when clicked/active)
  if (CH.sig && CH.sig.vsa) {
    const vsaRes = calcVSAIndicators(c);
    const vsaHtml = '<b>📊 VSA:</b> ' + (vsaRes.latestVsa ? vsaRes.latestVsa.text : 'Balanced');
    activeSigs.push(\`<div class="bt sbc" style="border-color:#10b981;cursor:pointer" onclick="toggleChartSignal('vsa')" title="Click to hide VSA">\${vsaHtml} <span style="font-size:10px;margin-left:4px;color:var(--mu)">✕</span></div>\`);
  }

  // Elliott Wave (Shows ONLY when clicked/active)
  if (CH.sig && CH.sig.elliott) {
    const ewRes = calcElliottWave(c);
    const ewHtml = '<b>🌊 Elliott:</b> ' + ewRes.currentWave + ' (' + ewRes.phase + ')';
    activeSigs.push(\`<div class="bt sbc" style="border-color:#8b5cf6;cursor:pointer" onclick="toggleChartSignal('elliott')" title="Click to hide Elliott Wave">\${ewHtml} <span style="font-size:10px;margin-left:4px;color:var(--mu)">✕</span></div>\`);
  }

  // Supply and Demand Zones (Shows ONLY when clicked/active)
  if (CH.sig && CH.sig.snd) {
    const sndRes = calcSupplyDemandZones(c);
    const sndHtml = '<b>🎯 S/D:</b> ' + (sndRes.activeDemand ? ('Demand ' + pf(sndRes.activeDemand.proximal)) : (sndRes.activeSupply ? ('Supply ' + pf(sndRes.activeSupply.proximal)) : 'Balanced'));
    activeSigs.push(\`<div class="bt sbc" style="border-color:#06b6d4;cursor:pointer" onclick="toggleChartSignal('snd')" title="Click to hide Supply & Demand">\${sndHtml} <span style="font-size:10px;margin-left:4px;color:var(--mu)">✕</span></div>\`);
  }

  // Quad, Wyckoff, ICT, SMC, CTR, S/R (Shows ONLY when clicked/active)
  if (CH.sig && CH.sig.quad && qRes) {
    activeSigs.push(\`<div class="bt sbc" onclick="setSigTab('Q')" title="Show Unified Quad Confluence details" style="border-color:#8b5cf6">\${q}</div>\`);
  }
  if (CH.sig && CH.sig.wy) {
    activeSigs.push(\`<div class="bt sbc" onclick="setSigTab('W')" title="Show Wyckoff details">\${w}</div>\`);
  }
  if (CH.sig && CH.sig.ict) {
    activeSigs.push(\`<div class="bt sbc" onclick="setSigTab('I')" title="Show ICT details">\${i}</div>\`);
  }
  if (CH.sig && CH.sig.smc) {
    activeSigs.push(\`<div class="bt sbc" onclick="setSigTab('M')" title="Show SMC details">\${smcLine()}</div>\`);
  }
  if (CH.sig && CH.sig.ctr) {
    activeSigs.push(\`<div class="bt sbc" onclick="setSigTab('CTR')" title="Show CTR details" style="border-color:#facc15">\${ctrHtml}</div>\`);
  }
  if (CH.sig && CH.sig.sr) {
    activeSigs.push(\`<div class="bt sbc" onclick="setSigTab('SR')" title="Show S/R details" style="border-color:#10b981">\${srHtml}</div>\`);
  }
  if (CH.sig && (CH.sig.inst || CH.sig.buysell)) {
    const flow = calcBuySellAndInstitutional((CH&&CH.sym)||'', c, (CH&&CH.tf)||'D', (CH&&CH.date)||'ALL');
    const latestBar = flow && flow.length ? flow[flow.length - 1] : null;
    if (latestBar) {
      const bPct = latestBar.volume > 0 ? Math.round((latestBar.buyVol / latestBar.volume) * 100) : 50;
      const instTxt = latestBar.instNet >= 0 
        ? \`<span style="color:#10b981;font-weight:800">🟢 Inst Inflow +\${nf(latestBar.instNet)}</span>\` 
        : \`<span style="color:#ef4444;font-weight:800">🔴 Inst Outflow -\${nf(Math.abs(latestBar.instNet))}</span>\`;
      activeSigs.push(\`<div class="bt sbc" onclick="setSigTab('FLOW')" title="Show Institutional Buy/Sell & Order Flow Matrix" style="border-color:#10b981;cursor:pointer">
        <b>🏛️ Inst Flow:</b> \${instTxt} | <b>📊 Buy/Sell:</b> <span style="color:#10b981;font-weight:700">\${bPct}% Buy</span> / <span style="color:#ef4444;font-weight:700">\${100-bPct}% Sell</span>
      </div>\`);
    }
  }

  if (activeSigs.length > 0) {
    $('sbar').innerHTML = \`<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">\${activeSigs.join('')}</div>\`;
  } else {
    $('sbar').innerHTML = \`
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0;padding:6px 12px;background:var(--card);border:1px solid var(--bd);border-radius:10px;font-size:12px">
        <span style="color:var(--mu);font-weight:700;display:flex;align-items:center;gap:4px">⚡ Click an option to reflect on chart:</span>
        <button class="ag-chip" onclick="toggleChartSignal('cndl')" style="cursor:pointer;padding:3px 9px;border-radius:6px;background:var(--bg);border:1px solid var(--bd);font-size:11.5px;font-weight:700">🕯️ Candlestick</button>
        <button class="ag-chip" onclick="toggleChartSignal('pa')" style="cursor:pointer;padding:3px 9px;border-radius:6px;background:var(--bg);border:1px solid var(--bd);font-size:11.5px;font-weight:700">⚡ Price Action</button>
        <button class="ag-chip" onclick="toggleChartSignal('orderflow')" style="cursor:pointer;padding:3px 9px;border-radius:6px;background:var(--bg);border:1px solid var(--bd);font-size:11.5px;font-weight:700">🌊 Order Flow</button>
        <button class="ag-chip" onclick="toggleChartSignal('mktprof')" style="cursor:pointer;padding:3px 9px;border-radius:6px;background:var(--bg);border:1px solid var(--bd);font-size:11.5px;font-weight:700">🏛️ Market Profile</button>
        <button class="ag-chip" onclick="toggleChartSignal('dow')" style="cursor:pointer;padding:3px 9px;border-radius:6px;background:var(--bg);border:1px solid var(--bd);font-size:11.5px;font-weight:700">📈 Dow Theory</button>
        <button class="ag-chip" onclick="toggleChartSignal('vsa')" style="cursor:pointer;padding:3px 9px;border-radius:6px;background:var(--bg);border:1px solid var(--bd);font-size:11.5px;font-weight:700">📊 VSA</button>
        <button class="ag-chip" onclick="toggleChartSignal('elliott')" style="cursor:pointer;padding:3px 9px;border-radius:6px;background:var(--bg);border:1px solid var(--bd);font-size:11.5px;font-weight:700">🌊 Elliott Wave</button>
        <button class="ag-chip" onclick="toggleChartSignal('snd')" style="cursor:pointer;padding:3px 9px;border-radius:6px;background:var(--bg);border:1px solid var(--bd);font-size:11.5px;font-weight:700">🎯 Supply/Demand</button>
        <button class="tv-btn" onclick="toggleSigMenu(event)" style="font-size:11px;padding:3px 9px;border-radius:6px;margin-left:auto">All Signals &amp; Overlays ▾</button>
      </div>
    \`;
  }`;

if (html.includes(targetRenderBarBlock)) {
  html = html.replace(targetRenderBarBlock, newRenderBarBlock);
  console.log('Updated renderBar() to ONLY show active options in sbar.');
} else {
  console.warn('Could not find targetRenderBarBlock');
}

fs.writeFileSync(path, html, 'utf8');
console.log('Successfully written update to ' + path);
