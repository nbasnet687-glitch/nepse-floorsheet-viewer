const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

const sIdx = html.indexOf('function buildScan(mode){');
const eIdx = html.indexOf('function runWyScan()', sIdx);

const newBuildScanBlock = `function buildScan(mode){
  const closeBtn = \`<button class="cb" onclick="$('cscan').style.display='none';CH.scan='';" style="padding:6px 14px;font-size:12.5px;font-weight:700;border-radius:8px;cursor:pointer;background:var(--bg);border:1px solid var(--bd);color:var(--text)" title="Close scanner panel">✕ Close</button>\`;
  const intro = \`<div class="msg" id="smsg2" style="margin:8px 0 12px;padding:8px 12px;background:rgba(59,130,246,0.08);border-left:3px solid #3b82f6;border-radius:6px;font-size:12px">Scans every stock of the selected day (\${cur}). Click a result to load it in the chart.</div><div id="sres" style="margin-top:8px"></div>\`;
  if(mode==='quad')$('cscan').innerHTML=\`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0 10px;border-bottom:1px solid var(--bd);margin-bottom:10px"><b style="font-size:15px;font-weight:800;display:flex;align-items:center;gap:8px">🏛️ Quad Confluence Scanner – Wyckoff + SMC + ICT + CTR</b>\${closeBtn}</div><div class="tools" style="margin:8px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <select id="qfilter"><option value="ALL">All Stocks (Ranked by Score)</option><option value="BUY">Strong Buy (Score &gt;= 50)</option><option value="SELL">Strong Sell (Score &lt;= -50)</option></select>
    <select id="qtf">\${TFOPT(CH.tf)}</select>\${rgBox('q')}<button class="p" onclick="runQuadScan()" style="background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#fff;padding:6px 14px;font-weight:700;border-radius:8px">Scan all stocks</button></div>\${intro}\`;
  else if(mode==='W')$('cscan').innerHTML=\`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0 10px;border-bottom:1px solid var(--bd);margin-bottom:10px"><b style="font-size:15px;font-weight:800;display:flex;align-items:center;gap:8px">🧭 Wyckoff Scanner – Accumulation / Distribution</b>\${closeBtn}</div><div class="tools" style="margin:8px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <select id="wtype"><option value="B">Accumulation + Distribution</option><option value="A">Accumulation only</option><option value="D">Distribution only</option></select>
    <select id="wph"><option value="">All phases</option><option value="1">Phase C or later (action zone)</option></select>
    <select id="wtf">\${TFOPT(CH.tf)}</select>\${rgBox('w')}<button class="p" onclick="runWyScan()" style="padding:6px 14px;font-weight:700;border-radius:8px">Scan all stocks</button></div>\${intro}\`;
  else $('cscan').innerHTML=\`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0 10px;border-bottom:1px solid var(--bd);margin-bottom:10px"><b style="font-size:15px;font-weight:800;display:flex;align-items:center;gap:8px">⚡ ICT Scanner – Buy / Sell Signals</b>\${closeBtn}</div><div class="tools" style="margin:8px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <select id="isd"><option value="B">Buy + Sell</option><option value="BUY">Buy only</option><option value="SELL">Sell only</option></select>
    <select id="ist"><option value="">All setups</option><option value="S">Liquidity sweep + MSS</option><option value="F">Displacement + FVG retest</option></select>
    <select id="itf">\${TFOPT(CH.tf)}</select>\${rgBox('i')}
    <label class="chk" style="display:flex;align-items:center;gap:6px">signal in last <input id="ilb" type="number" value="5" style="width:50px;padding:4px 8px;border-radius:6px"> candles</label><button class="p" onclick="runIctScan()" style="padding:6px 14px;font-weight:700;border-radius:8px">Scan all stocks</button></div>\${intro}\`;
}

function runQuadScan(){
  const filt=$('qfilter').value,tf=$('qtf').value,rg=($('qrg')?$('qrg').value:'all'),d=store[cur],R=[];
  if(!d||!d.stocks)return;
  const qfVal=($('qf')?$('qf').value:'');
  const qtVal=($('qt')?$('qt').value:'');
  for(const s of d.stocks){
    const c=scanCandles(s.sym,tf,rg,qfVal,qtVal);if(!c||c.length<10)continue;
    const q=getUnifiedWyckoffSmcIctCtr(c,s.sym,s.ltp,s);
    if(filt==='BUY' && q.score < 50) continue;
    if(filt==='SELL' && q.score > -50) continue;
    R.push({sym:s.sym, q, s});
  }
  R.sort((a,b)=>b.q.score - a.q.score);
  $('smsg2').textContent=\`Found \${R.length} stocks. Sorted by Quad Confluence score (highest first).\`;
  const h='<th class="l">Stock</th><th>Score</th><th>Verdict</th><th>Wyckoff</th><th>SMC</th><th>ICT</th><th>CTR</th><th>Entry</th><th>Stop</th><th>Target</th><th>R:R</th>';
  const rows=R.map(({sym,q,s})=>{
    const col=q.score>=50?'pos':(q.score<=-50?'neg':'');
    return {
      sym,
      html:\`<td class="l sym"><b>\${sym}</b><br><small style="color:var(--mu)">\${s.name||''}</small></td>
            <td><b class="\${col}">\${q.score>0?'+':''}\${q.score}</b></td>
            <td><span class="pill \${q.score>=30?'bullish':(q.score<=-30?'bearish':'neutral')}">\${q.verdict}</span></td>
            <td>\${q.wy.phase}</td>
            <td>\${q.smc.zone}</td>
            <td>\${q.ict.status}</td>
            <td>\${q.ctr.status}</td>
            <td>\${pf(q.entry)}</td>
            <td>\${pf(q.sl)}</td>
            <td>\${pf(q.tp1)}</td>
            <td><b>\${q.rr}</b></td>\`
    };
  });
  $('sres').innerHTML=scanTable(h,rows,tf);
}
function scanTable(h,rows,tf){
  return rows.length?\`<div class="wrap" style="max-height:380px;animation:none;overflow-y:auto"><table><thead><tr>\${h}</tr></thead><tbody>\${rows.map(r=>\`<tr onclick="setSym('\${r.sym}','\${tf}')">\${r.html}</tr>\`).join('')}</tbody></table></div>\`:'';
}
`;

html = html.substring(0, sIdx) + newBuildScanBlock + html.substring(eIdx);
fs.writeFileSync(indexPath, html, 'utf8');
console.log('Updated buildScan and scanTable in index.html');
