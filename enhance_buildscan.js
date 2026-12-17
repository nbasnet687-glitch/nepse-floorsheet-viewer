const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

const oldBuildScan = `function buildScan(mode){
  const closeBtn = \`<button class="cb" onclick="$('cscan').style.display='none';CH.scan='';" style="padding:4px 10px;font-size:12px;border-radius:8px;cursor:pointer" title="Close scanner panel">✕ Close</button>\`;
  const intro=\`<div class="msg" id="smsg2">Scans every stock of the selected day (\${cur}). Click a result to load it in the chart.</div><div id="sres"></div>\`;
  if(mode==='quad')$('cscan').innerHTML=\`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b>🏛️ Quad Confluence Scanner – Wyckoff + SMC + ICT + CTR</b>\${closeBtn}</div><div class="tools" style="margin:8px 0">
    <select id="qfilter"><option value="ALL">All Stocks (Ranked by Score)</option><option value="BUY">Strong Buy (Score &gt;= 50)</option><option value="SELL">Strong Sell (Score &lt;= -50)</option></select>
    <select id="qtf">\${TFOPT(CH.tf)}</select>\${rgBox('q')}<button class="p" onclick="runQuadScan()" style="background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#fff">Scan all stocks</button></div>\${intro}\`;
  else if(mode==='W')$('cscan').innerHTML=\`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b>🧭 Wyckoff scanner – accumulation / distribution</b>\${closeBtn}</div><div class="tools" style="margin:8px 0">
    <select id="wtype"><option value="B">Accumulation + Distribution</option><option value="A">Accumulation only</option><option value="D">Distribution only</option></select>
    <select id="wph"><option value="">All phases</option><option value="1">Phase C or later (action zone)</option></select>
    <select id="wtf">\${TFOPT(CH.tf)}</select>\${rgBox('w')}<button class="p" onclick="runWyScan()">Scan all stocks</button></div>\${intro}\`;
  else $('cscan').innerHTML=\`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b>⚡ ICT scanner – buy / sell signals</b>\${closeBtn}</div><div class="tools" style="margin:8px 0">
    <select id="isd"><option value="B">Buy + Sell</option><option value="BUY">Buy only</option><option value="SELL">Sell only</option></select>
    <select id="ist"><option value="">All setups</option><option value="S">Liquidity sweep + MSS</option><option value="O">OTE retracement</option><option value="F">FVG continuation</option></select>
    <select id="itf">\${TFOPT(CH.tf)}</select>\${rgBox('i')}<button class="p" onclick="runIctScan()">Scan all stocks</button></div>\${intro}\`;
}`;

const newBuildScan = `function buildScan(mode){
  const closeBtn = \`<button class="cb" onclick="$('cscan').style.display='none';CH.scan='';" style="padding:6px 14px;font-size:12px;font-weight:700;border-radius:8px;cursor:pointer" title="Close scanner panel">✕ Close</button>\`;
  const intro=\`<div class="msg" id="smsg2" style="margin:10px 0 14px;padding:8px 14px;background:rgba(59,130,246,0.1);border-left:3px solid #3b82f6;border-radius:6px;font-size:12px">Scans every stock of the selected day (\${cur}). Click a result to load it in the chart.</div><div id="sres" style="margin-top:10px"></div>\`;
  if(mode==='quad')$('cscan').innerHTML=\`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;border-bottom:1px solid var(--bd);margin-bottom:10px"><b style="font-size:15px;display:flex;align-items:center;gap:8px">🏛️ Quad Confluence Scanner – Wyckoff + SMC + ICT + CTR</b>\${closeBtn}</div><div class="tools" style="margin:8px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <select id="qfilter"><option value="ALL">All Stocks (Ranked by Score)</option><option value="BUY">Strong Buy (Score &gt;= 50)</option><option value="SELL">Strong Sell (Score &lt;= -50)</option></select>
    <select id="qtf">\${TFOPT(CH.tf)}</select>\${rgBox('q')}<button class="p" onclick="runQuadScan()" style="background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#fff;padding:6px 14px;border-radius:8px;font-weight:700">Scan all stocks</button></div>\${intro}\`;
  else if(mode==='W')$('cscan').innerHTML=\`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;border-bottom:1px solid var(--bd);margin-bottom:10px"><b style="font-size:15px;display:flex;align-items:center;gap:8px">🧭 Wyckoff Scanner – Accumulation / Distribution</b>\${closeBtn}</div><div class="tools" style="margin:8px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <select id="wtype"><option value="B">Accumulation + Distribution</option><option value="A">Accumulation only</option><option value="D">Distribution only</option></select>
    <select id="wph"><option value="">All phases</option><option value="1">Phase C or later (action zone)</option></select>
    <select id="wtf">\${TFOPT(CH.tf)}</select>\${rgBox('w')}<button class="p" onclick="runWyScan()" style="padding:6px 14px;border-radius:8px;font-weight:700">Scan all stocks</button></div>\${intro}\`;
  else $('cscan').innerHTML=\`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;border-bottom:1px solid var(--bd);margin-bottom:10px"><b style="font-size:15px;display:flex;align-items:center;gap:8px">⚡ ICT Scanner – Buy / Sell Signals</b>\${closeBtn}</div><div class="tools" style="margin:8px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <select id="isd"><option value="B">Buy + Sell</option><option value="BUY">Buy only</option><option value="SELL">Sell only</option></select>
    <select id="ist"><option value="">All setups</option><option value="S">Liquidity sweep + MSS</option><option value="O">OTE retracement</option><option value="F">FVG continuation</option></select>
    <select id="itf">\${TFOPT(CH.tf)}</select>\${rgBox('i')}<button class="p" onclick="runIctScan()" style="padding:6px 14px;border-radius:8px;font-weight:700">Scan all stocks</button></div>\${intro}\`;
}`;

if (html.includes(oldBuildScan)) {
  html = html.replace(oldBuildScan, newBuildScan);
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('Successfully styled buildScan headers and layout');
} else {
  console.log('buildScan exact string not matched, checking differences...');
}
