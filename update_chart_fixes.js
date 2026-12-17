// update_chart_fixes.js
const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

// 1. Fix .cbox overflow and #mc flex sizing
const oldCboxCss = `.cbox {
  width: min(1520px, 98vw); height: 96vh;
  display: flex; flex-direction: column;
  background: var(--bg); border: 1px solid var(--bd);
  border-radius: 16px; padding: 12px 18px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.5);
  animation: pop .25s cubic-bezier(0.16, 1, 0.3, 1) both;
  overflow: hidden;
}`;

const newCboxCss = `.cbox {
  width: min(1520px, 98vw); height: 96vh;
  display: flex; flex-direction: column;
  background: var(--bg); border: 1px solid var(--bd);
  border-radius: 16px; padding: 12px 18px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.5);
  animation: pop .25s cubic-bezier(0.16, 1, 0.3, 1) both;
  overflow-y: auto !important;
  overflow-x: hidden;
}`;

if (!html.includes(oldCboxCss)) {
  console.error('Could not find oldCboxCss');
  process.exit(1);
}
html = html.replace(oldCboxCss, newCboxCss);
console.log('1. Updated .cbox CSS to overflow-y: auto');

const oldMcCss = `#mc {
  flex: 1; min-height: 480px; width: 100%;
  position: relative; border-radius: 8px;
  margin-top: 4px;
}`;

const newMcCss = `#mc {
  flex: 0 0 480px; min-height: 480px; width: 100%;
  position: relative; border-radius: 8px;
  margin-top: 4px;
}`;

if (!html.includes(oldMcCss)) {
  console.error('Could not find oldMcCss');
  process.exit(1);
}
html = html.replace(oldMcCss, newMcCss);
console.log('2. Updated #mc CSS to flex: 0 0 480px');

// 3. Fix #cscan div inline styling in line ~8190
const oldCscanDiv = `<div id="cscan" style="display:none;min-height:200px;max-height:540px;overflow:auto;margin:14px 0;padding:16px 20px;border:1.5px solid var(--bd);border-radius:14px;background:var(--card);box-shadow:0 8px 24px rgba(0,0,0,0.22)"></div>`;
const newCscanDiv = `<div id="cscan" style="display:none;min-height:280px;max-height:600px;overflow-y:auto;margin:14px 0;padding:16px 20px;border:1.5px solid var(--bd);border-radius:14px;background:var(--card);box-shadow:0 8px 24px rgba(0,0,0,0.22)"></div>`;

if (!html.includes(oldCscanDiv)) {
  console.error('Could not find oldCscanDiv');
  process.exit(1);
}
html = html.replace(oldCscanDiv, newCscanDiv);
console.log('3. Updated #cscan container styling');

// 4. Update openChart header badge to display active constant date
const oldBadgeLogic = `  if ($('csPill')) $('csPill').style.display = 'none';
  if (false) {
    if (st) {
      const isGain = (st.pct || 0) >= 0;
      $('csPill').style.display = 'inline-flex';
      $('csPill').className = isGain ? 'badge-gain' : 'badge-loss';
      $('csPill').textContent = 'Rs ' + (st.ltp || 0) + ' (' + (isGain ? '+' : '') + (st.pct ? st.pct.toFixed(2) : '0.00') + '%)';
    } else {
      $('csPill').style.display = 'none';
    }
  }`;

const newBadgeLogic = `  if ($('csPill')) {
    if (st) {
      const isGain = (st.pct || 0) >= 0;
      const effDate = (typeof getEffectiveMarketDate === 'function') ? getEffectiveMarketDate() : (cur || '2026-10-26');
      $('csPill').style.display = 'inline-flex';
      $('csPill').className = isGain ? 'badge-gain' : 'badge-loss';
      $('csPill').style.alignItems = 'center';
      $('csPill').style.gap = '6px';
      $('csPill').style.padding = '3px 10px';
      $('csPill').style.borderRadius = '8px';
      $('csPill').style.fontSize = '12px';
      $('csPill').style.fontWeight = '700';
      $('csPill').innerHTML = '<span>Rs ' + (st.ltp || 0) + ' (' + (isGain ? '+' : '') + (st.pct ? st.pct.toFixed(2) : '0.00') + '%)</span><span style=\"opacity:0.75;font-size:11px;font-weight:600\">• ' + effDate + '</span>';
    } else {
      $('csPill').style.display = 'none';
    }
  }`;

if (!html.includes(oldBadgeLogic)) {
  console.error('Could not find oldBadgeLogic');
  process.exit(1);
}
html = html.replace(oldBadgeLogic, newBadgeLogic);
console.log('4. Updated openChart csPill to display LTP, pct, and constant market date');

// 5. Add getEffectiveMarketDate() and replace candlesFor daily logic
const oldCandlesForDaily = `  if(tf==='D'){
    const todayStr = (window.LATEST_MARKET_DATE || new Date().toISOString().slice(0, 10));
    const liveStock = (window.SHARESANSAR_LIVE_STOCKS || []).find(x => x.sym === sym)
      || (typeof store !== 'undefined' && cur && store[cur] && store[cur].stocks ? store[cur].stocks.find(x => x.sym === sym) : null)
      || (typeof LATEST_NEPSE_TODAY_STOCKS !== 'undefined' ? LATEST_NEPSE_TODAY_STOCKS.find(x => x.sym === sym) : null);

    if (window.CLOUD_CANDLES_CACHE && window.CLOUD_CANDLES_CACHE[sym] && window.CLOUD_CANDLES_CACHE[sym].length) {
      const cList = window.CLOUD_CANDLES_CACHE[sym].slice();
      if (typeof store !== 'undefined') {
        for (const [d, sData] of Object.entries(store)) {
          if (sData && sData.stocks) {
            const st = sData.stocks.find(x => x.sym === sym);
            if (st && st.ltp) {
              const exIdx = cList.findIndex(c => c.time === d);
              const bar = {
                time: d,
                open: st.fo || st.open || st.ltp,
                high: Math.max(st.hi || st.ltp, st.ltp),
                low: Math.min(st.lo || st.ltp, st.ltp),
                close: st.ltp,
                volume: st.qty || 100,
                turnover: st.amt || (st.qty * st.ltp)
              };
              if (exIdx !== -1) cList[exIdx] = bar;
              else cList.push(bar);
            }
          }
        }
      }
      if (liveStock && liveStock.ltp) {
        const liveBar = {
          time: todayStr,
          open: liveStock.open || liveStock.fo || liveStock.ltp,
          high: Math.max(liveStock.hi || liveStock.ltp, liveStock.ltp),
          low: Math.min(liveStock.lo || liveStock.ltp, liveStock.ltp),
          close: liveStock.ltp,
          volume: liveStock.qty || liveStock.vol || 1000,
          turnover: liveStock.amt || (liveStock.qty * liveStock.ltp)
        };
        const exIdx = cList.findIndex(c => c.time === todayStr);
        if (exIdx !== -1) cList[exIdx] = liveBar;
        else cList.push(liveBar);
      }
      return cList.sort((a,b) => a.time.localeCompare(b.time));
    }

    const h = Object.assign({}, (HIST && HIST[sym]) || {});
    if (typeof store !== 'undefined') {
      for (const [d, sData] of Object.entries(store)) {
        if (!h[d] && sData && sData.stocks) {
          const st = sData.stocks.find(x => x.sym === sym);
          if (st && st.ltp) {
            h[d] = [st.fo || st.open || st.ltp, Math.max(st.hi || st.ltp, st.ltp), Math.min(st.lo || st.ltp, st.ltp), st.ltp, st.qty || 100];
          }
        }
      }
    }
    const days = Object.keys(h).sort();
    let cList = [];
    if (days.length) {
      cList = days.map(d => {
        const item = h[d];
        const open = Array.isArray(item) ? item[0] : (item.open ?? item.o ?? 0);
        const high = Array.isArray(item) ? item[1] : (item.high ?? item.h ?? open);
        const low = Array.isArray(item) ? item[2] : (item.low ?? item.l ?? open);
        const close = Array.isArray(item) ? item[3] : (item.close ?? item.c ?? open);
        const volume = Array.isArray(item) ? item[4] : (item.volume ?? item.v ?? item.qty ?? 100);
        return { time: d, open, high, low, close, volume, turnover: volume * close };
      });
    }

    if (liveStock && liveStock.ltp) {
      const liveBar = {
        time: todayStr,
        open: liveStock.open || liveStock.fo || liveStock.ltp,
        high: Math.max(liveStock.hi || liveStock.ltp, liveStock.ltp),
        low: Math.min(liveStock.lo || liveStock.ltp, liveStock.ltp),
        close: liveStock.ltp,
        volume: liveStock.qty || liveStock.vol || 1000,
        turnover: liveStock.amt || (liveStock.qty * liveStock.ltp)
      };
      const exIdx = cList.findIndex(c => c.time === todayStr);
      if (exIdx !== -1) cList[exIdx] = liveBar;
      else cList.push(liveBar);
    }
    if (cList.length) return cList.sort((a,b) => a.time.localeCompare(b.time));
  }`;

const newCandlesForDaily = `  if(tf==='D'){
    const effectiveDate = getEffectiveMarketDate();
    let cList = [];
    if (window.CLOUD_CANDLES_CACHE && window.CLOUD_CANDLES_CACHE[sym] && window.CLOUD_CANDLES_CACHE[sym].length) {
      cList = window.CLOUD_CANDLES_CACHE[sym].slice();
    } else {
      const h = Object.assign({}, (HIST && HIST[sym]) || {});
      const days = Object.keys(h).sort();
      if (days.length) {
        cList = days.map(d => {
          const item = h[d];
          const open = Array.isArray(item) ? item[0] : (item.open ?? item.o ?? 0);
          const high = Array.isArray(item) ? item[1] : (item.high ?? item.h ?? open);
          const low = Array.isArray(item) ? item[2] : (item.low ?? item.l ?? open);
          const close = Array.isArray(item) ? item[3] : (item.close ?? item.c ?? open);
          const volume = Array.isArray(item) ? item[4] : (item.volume ?? item.v ?? item.qty ?? 100);
          return { time: d, open, high, low, close, volume, turnover: volume * close };
        });
      }
    }

    // Merge in all uploaded sessions from store
    if (typeof store !== 'undefined') {
      for (const [d, sData] of Object.entries(store)) {
        if (d && d !== 'ALL' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d) && sData && sData.stocks) {
          const st = sData.stocks.find(x => x.sym === sym);
          if (st && st.ltp) {
            const exIdx = cList.findIndex(c => c.time === d);
            const bar = {
              time: d,
              open: st.fo || st.open || st.ltp,
              high: Math.max(st.hi || st.ltp, st.ltp, st.open || st.ltp),
              low: Math.min(st.lo || st.ltp, st.ltp, st.open || st.ltp),
              close: st.ltp,
              volume: st.qty || 100,
              turnover: st.amt || (st.qty * st.ltp)
            };
            if (exIdx !== -1) cList[exIdx] = bar;
            else cList.push(bar);
          }
        }
      }
    }

    // ShareSansar Live Market update (strictly on confirmed market trading date, never phantom calendar dates)
    const ssLive = (typeof window.SHARESANSAR_LIVE_STOCKS !== 'undefined' && Array.isArray(window.SHARESANSAR_LIVE_STOCKS) && window.SHARESANSAR_LIVE_STOCKS.length > 0)
      ? window.SHARESANSAR_LIVE_STOCKS.find(x => x.sym === sym)
      : null;

    if (ssLive && ssLive.ltp) {
      const liveTargetDate = window.SHARESANSAR_MARKET_DATE || effectiveDate;
      const exIdx = cList.findIndex(c => c.time === liveTargetDate);
      const liveBar = {
        time: liveTargetDate,
        open: ssLive.open || ssLive.prevClose || ssLive.ltp,
        high: Math.max(ssLive.hi || ssLive.ltp, ssLive.ltp, ssLive.open || ssLive.ltp),
        low: Math.min(ssLive.lo || ssLive.ltp, ssLive.ltp, ssLive.open || ssLive.ltp),
        close: ssLive.ltp,
        volume: ssLive.qty || ssLive.vol || 1000,
        turnover: ssLive.amt || (ssLive.qty * ssLive.ltp)
      };
      if (exIdx !== -1) cList[exIdx] = liveBar;
      else cList.push(liveBar);
    }

    // Enforce strictly unique dates and sorted chronologically
    const dateMap = new Map();
    for (const b of cList) {
      if (b && b.time && /^\\d{4}-\\d{2}-\\d{2}$/.test(b.time)) {
        dateMap.set(b.time, b);
      }
    }
    const cleanList = Array.from(dateMap.values()).sort((a,b) => a.time.localeCompare(b.time));
    if (cleanList.length) return cleanList;
  }`;

if (!html.includes(oldCandlesForDaily)) {
  console.error('Could not find oldCandlesForDaily');
  process.exit(1);
}
html = html.replace(oldCandlesForDaily, newCandlesForDaily);
console.log('5. Replaced candlesFor daily bar logic with constant effectiveDate handling');

// 6. Insert getEffectiveMarketDate function right before candlesFor
const getEffDateFn = `function getEffectiveMarketDate() {
  if (window.SHARESANSAR_MARKET_DATE && /^\\d{4}-\\d{2}-\\d{2}$/.test(window.SHARESANSAR_MARKET_DATE)) {
    return window.SHARESANSAR_MARKET_DATE;
  }
  if (typeof cur !== 'undefined' && cur && cur !== 'ALL' && typeof store !== 'undefined' && store[cur]) {
    return cur;
  }
  if (typeof store !== 'undefined' && store) {
    const ks = Object.keys(store).filter(d => d && d !== 'ALL' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort();
    if (ks.length) return ks[ks.length - 1];
  }
  if (typeof RAW_TRADES !== 'undefined' && RAW_TRADES) {
    const ks = Object.keys(RAW_TRADES).filter(d => d && d !== 'ALL' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort();
    if (ks.length) return ks[ks.length - 1];
  }
  if (window.LATEST_MARKET_DATE && /^\\d{4}-\\d{2}-\\d{2}$/.test(window.LATEST_MARKET_DATE)) {
    return window.LATEST_MARKET_DATE;
  }
  return '2026-10-26';
}
window.getEffectiveMarketDate = getEffectiveMarketDate;
`;

html = html.replace('function candlesFor(sym,tf,date){', getEffDateFn + '\nfunction candlesFor(sym,tf,date){');
console.log('6. Inserted getEffectiveMarketDate function');

// 7. Update toggleScan to scroll into view cleanly with block: 'start'
const oldToggleScan = `  p.scrollIntoView({behavior:'smooth',block:'nearest'});
}`;

const newToggleScan = `  setTimeout(() => {
    p.scrollIntoView({behavior:'smooth',block:'start'});
  }, 40);
}`;

if (!html.includes(oldToggleScan)) {
  console.error('Could not find oldToggleScan');
  process.exit(1);
}
html = html.replace(oldToggleScan, newToggleScan);
console.log('7. Updated toggleScan to scroll smoothly with block: start');

// 8. Update toggleChartSignal to scroll down box into clear view with block: 'start'
const oldToggleChartSigScroll = `  // Smooth scroll down box into clear view
  setTimeout(() => {
    const sgEl = document.getElementById('sg');
    if (sgEl) sgEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 100);`;

const newToggleChartSigScroll = `  // Smooth scroll down box into clear full view
  setTimeout(() => {
    const sgEl = document.getElementById('sg');
    if (sgEl) sgEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 60);`;

if (!html.includes(oldToggleChartSigScroll)) {
  console.error('Could not find oldToggleChartSigScroll');
  process.exit(1);
}
html = html.replace(oldToggleChartSigScroll, newToggleChartSigScroll);
console.log('8. Updated toggleChartSignal to scroll down box with block: start');

// 9. Add "📋 Buy/Sell Directives ↓" shortcut button in #tools and "⬆ Back to Chart" in #sg
const oldToolsScanButtons = `<button class="p" onclick="toggleScan('quad')" title="Unified Quad Confluence (Wyckoff + SMC + ICT + CTR)">🏛️ Quad scan</button><button class="p" onclick="toggleScan('W')" title="Wyckoff Accumulation/Distribution Scanner">🧭 Wyckoff scan</button><button class="p" onclick="toggleScan('I')" title="ICT Liquidity & MSS Scanner">⚡ ICT scan</button>\`+`;
const newToolsScanButtons = `<button class="p" onclick="toggleScan('quad')" title="Unified Quad Confluence (Wyckoff + SMC + ICT + CTR)">🏛️ Quad scan</button><button class="p" onclick="toggleScan('W')" title="Wyckoff Accumulation/Distribution Scanner">🧭 Wyckoff scan</button><button class="p" onclick="toggleScan('I')" title="ICT Liquidity & MSS Scanner">⚡ ICT scan</button>\`+
    \`<button class="tv-btn" onclick="const sg=$('sg');if(sg)sg.scrollIntoView({behavior:'smooth',block:'start'});" title="Jump directly to When to Buy and When to Sell Directives" style="font-weight:800;color:var(--ac);border-color:var(--ac)">📋 Buy/Sell Directives ↓</button>\`+`;

if (!html.includes(oldToolsScanButtons)) {
  console.error('Could not find oldToolsScanButtons');
  process.exit(1);
}
html = html.replace(oldToolsScanButtons, newToolsScanButtons);
console.log('9. Added Buy/Sell Directives jump button in #tools');

// 10. In drawSignalTabs, add top banner with back-to-chart button
const oldDrawSigTabsHeader = `  const pill=(b,x)=>\`<span class="pill \${b}">\${x||b}</span>\`,s=wy.summary;
  let h=\`<div class="tools" style="margin:18px 0 10px;gap:6px;flex-wrap:wrap">`;

const newDrawSigTabsHeader = `  const pill=(b,x)=>\`<span class="pill \${b}">\${x||b}</span>\`,s=wy.summary;
  let h=\`<div style="display:flex;align-items:center;justify-content:space-between;margin:16px 0 6px;padding-bottom:8px;border-bottom:1px solid var(--bd)">
    <b style="font-size:15px;color:var(--tx);display:flex;align-items:center;gap:8px"><span>🎯</span> Strategic Trading Directives (When to Buy &amp; When to Sell)</b>
    <button class="cb" onclick="const mc=$('mc');if(mc)mc.scrollIntoView({behavior:'smooth',block:'start'});" style="padding:4px 10px;border-radius:8px;font-size:11.5px;font-weight:700;cursor:pointer">⬆ Back to Chart</button>
  </div>
  <div class="tools" style="margin:8px 0 10px;gap:6px;flex-wrap:wrap">`;

if (!html.includes(oldDrawSigTabsHeader)) {
  console.error('Could not find oldDrawSigTabsHeader');
  process.exit(1);
}
html = html.replace(oldDrawSigTabsHeader, newDrawSigTabsHeader);
console.log('10. Added top header bar with Back to Chart button in drawSignalTabs');

// 11. In fetchShareSansarLiveMarket, save data.marketDate if returned
const oldSsLiveSave = `      window.SHARESANSAR_LIVE_STOCKS = data.stocks;
      window.SHARESANSAR_SUMMARY = data.summary;
      window.SHARESANSAR_AS_OF = data.asOf;`;

const newSsLiveSave = `      window.SHARESANSAR_LIVE_STOCKS = data.stocks;
      window.SHARESANSAR_SUMMARY = data.summary;
      window.SHARESANSAR_AS_OF = data.asOf;
      if (data.marketDate) {
        window.SHARESANSAR_MARKET_DATE = data.marketDate;
      }`;

if (!html.includes(oldSsLiveSave)) {
  console.error('Could not find oldSsLiveSave');
  process.exit(1);
}
html = html.replace(oldSsLiveSave, newSsLiveSave);
console.log('11. Updated fetchShareSansarLiveMarket to store marketDate');

fs.writeFileSync(indexPath, html, 'utf8');
console.log('All fixes successfully applied to index.html!');
