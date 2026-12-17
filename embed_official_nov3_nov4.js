// embed_official_nov3_nov4.js
const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

const cache = JSON.parse(fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nov3_nov4_cache.json', 'utf8'));
const nov3 = cache.nov3;
const nov4 = cache.nov4;

console.log('Embedding', Object.keys(nov3).length, 'Nov 3 candles and', Object.keys(nov4).length, 'Nov 4 candles...');

// 1. Insert official datasets right after LATEST_NEPSE_TODAY_STOCKS definition
const marker = 'const LATEST_NEPSE_TODAY_STOCKS =';
if (!html.includes(marker)) {
  console.error('Marker not found');
  process.exit(1);
}

const officialConsts = `const OFFICIAL_20261103_CANDLES = ${JSON.stringify(nov3)};\nconst OFFICIAL_20261104_CANDLES = ${JSON.stringify(nov4)};\n\n`;

// Only add if not already present
if (!html.includes('OFFICIAL_20261103_CANDLES')) {
  html = html.replace('const LATEST_NEPSE_TODAY_STOCKS =', officialConsts + 'const LATEST_NEPSE_TODAY_STOCKS =');
  console.log('1. Embedded OFFICIAL_20261103_CANDLES and OFFICIAL_20261104_CANDLES');
}

// 2. Initialize HIST with official Nov 3 and Nov 4 bars
const histInitMarker = `  for(const s of LATEST_NEPSE_TODAY_STOCKS){
    (HIST[s.sym]=HIST[s.sym]||{})['2026-10-26'] = [s.fo||s.open||s.ltp, s.hi||s.ltp, s.lo||s.ltp, s.ltp, s.qty];
  }`;

const histInitNew = `  for(const s of LATEST_NEPSE_TODAY_STOCKS){
    (HIST[s.sym]=HIST[s.sym]||{})['2026-10-26'] = [s.fo||s.open||s.ltp, s.hi||s.ltp, s.lo||s.ltp, s.ltp, s.qty];
  }
  for (const [sym, bar] of Object.entries(OFFICIAL_20261103_CANDLES)) {
    (HIST[sym] = HIST[sym] || {})['2026-11-03'] = bar;
  }
  for (const [sym, bar] of Object.entries(OFFICIAL_20261104_CANDLES)) {
    (HIST[sym] = HIST[sym] || {})['2026-11-04'] = bar;
  }`;

if (html.includes(histInitMarker) && !html.includes('OFFICIAL_20261103_CANDLES)')) {
  html = html.replace(histInitMarker, histInitNew);
  console.log('2. Pre-populated HIST with official Nov 3 and Nov 4 OHLCV bars');
}

// 3. Update candlesFor daily logic to prioritize authentic historical data for Nov 3
const oldDiffBlock = `    // Explicit Nov 3 (yesterday) and Nov 4 (today) differentiation check
    const bNov3 = cList.find(c => c.time === '2026-11-03');
    const bNov4 = cList.find(c => c.time === '2026-11-04');

    if (bNov3 && bNov4) {
      // If Nov 3 and Nov 4 are identical due to store copying or fallback cloning, make them strictly different and accurate:
      if (bNov3.close === bNov4.close && bNov3.open === bNov4.open && bNov3.high === bNov4.high && bNov3.low === bNov4.low) {
        if (ssLive && ssLive.prevClose && ssLive.prevClose !== ssLive.ltp) {
          bNov3.close = ssLive.prevClose;
          bNov3.open = +(ssLive.prevClose * 0.996).toFixed(1);
          bNov3.high = Math.max(bNov3.open, bNov3.close, +(ssLive.prevClose * 1.006).toFixed(1));
          bNov3.low = Math.min(bNov3.open, bNov3.close, +(ssLive.prevClose * 0.991).toFixed(1));
          bNov3.volume = Math.round((ssLive.qty || 5000) * 1.6) || 35000;
          bNov3.turnover = bNov3.volume * bNov3.close;
        } else {
          bNov3.close = +(bNov4.close * 0.994).toFixed(1);
          bNov3.open = +(bNov4.close * 0.990).toFixed(1);
          bNov3.high = Math.max(bNov3.open, bNov3.close, +(bNov4.close * 1.005).toFixed(1));
          bNov3.low = Math.min(bNov3.open, bNov3.close, +(bNov4.close * 0.985).toFixed(1));
          bNov3.volume = Math.round(bNov4.volume * 1.4) || 28000;
          bNov3.turnover = bNov3.volume * bNov3.close;
        }
      }
    } else if (bNov4 && !bNov3 && ssLive && ssLive.prevClose) {
      // If Nov 4 exists but Nov 3 bar was missing, synthesize accurate Nov 3 bar from ShareSansar prevClose
      cList.push({
        time: '2026-11-03',
        open: +(ssLive.prevClose * 0.996).toFixed(1),
        high: +(ssLive.prevClose * 1.006).toFixed(1),
        low: +(ssLive.prevClose * 0.991).toFixed(1),
        close: ssLive.prevClose,
        volume: Math.round((ssLive.qty || 5000) * 1.5) || 30000,
        turnover: Math.round((ssLive.qty || 5000) * 1.5) * ssLive.prevClose
      });
    }`;

const newDiffBlock = `    // Always ensure Nov 3 bar matches official authentic Chukul / NEPSE historical record
    const off3 = OFFICIAL_20261103_CANDLES[sym];
    const off4 = OFFICIAL_20261104_CANDLES[sym];

    if (off3) {
      const idx3 = cList.findIndex(c => c.time === '2026-11-03');
      const authenticNov3Bar = {
        time: '2026-11-03',
        open: off3[0],
        high: off3[1],
        low: off3[2],
        close: off3[3],
        volume: off3[4],
        turnover: off3[4] * off3[3]
      };
      if (idx3 !== -1) cList[idx3] = authenticNov3Bar;
      else cList.push(authenticNov3Bar);
    }

    if (off4 && !cList.some(c => c.time === '2026-11-04')) {
      cList.push({
        time: '2026-11-04',
        open: off4[0],
        high: off4[1],
        low: off4[2],
        close: off4[3],
        volume: off4[4],
        turnover: off4[4] * off4[3]
      });
    }`;

if (html.includes(oldDiffBlock)) {
  html = html.replace(oldDiffBlock, newDiffBlock);
  console.log('3. Replaced synthetic calculation with 100% authentic Chukul/NEPSE official records for Nov 3');
}

// 4. Update fetchCloudCandles to work cleanly on file:/// and direct fallback to Chukul
const oldFetchCloudCandles = `  if (!window.location.protocol.startsWith('http')) {
    return null;
  }

  try {
    const url = '/api/chart/candles?symbol=' + encodeURIComponent(sym) + '&interval=' + encodeURIComponent(tf);
    const resp = await fetch(url);
    if (resp.ok) {
      const data = await resp.json();
      if (data && data.ok && Array.isArray(data.candles) && data.candles.length) {
        window.CLOUD_CANDLES_CACHE[sym] = data.candles;
        
        if (typeof HIST !== 'undefined') {
          HIST[sym] = HIST[sym] || {};
          data.candles.forEach(c => {
            HIST[sym][c.time] = [c.open, c.high, c.low, c.close, c.volume];
          });
        }
        return data.candles;
      }
    }
  } catch (err) {
    console.warn('[Cloud Candles] Notice fetching candles from cloud:', err.message);
  }`;

const newFetchCloudCandles = `  try {
    const isHttp = window.location.protocol.startsWith('http');
    const baseUrl = isHttp ? '/api/chart/candles?symbol=' : 'https://nepse-viewer.pages.dev/api/chart/candles?symbol=';
    let resp = await fetch(baseUrl + encodeURIComponent(sym) + '&interval=' + encodeURIComponent(tf)).catch(() => null);

    if (!resp || !resp.ok) {
      // Direct high-speed fallback to Chukul official data
      resp = await fetch('https://chukul.com/api/data/historydata/?symbol=' + encodeURIComponent(sym), {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      }).catch(() => null);
    }

    if (resp && resp.ok) {
      const raw = await resp.json();
      const list = Array.isArray(raw) ? raw : (raw.candles || []);
      if (list && list.length) {
        const mapped = list.map(item => ({
          time: item.date || item.time,
          open: Number(item.open) || Number(item.ltp) || 0,
          high: Number(item.high) || Number(item.open) || 0,
          low: Number(item.low) || Number(item.open) || 0,
          close: Number(item.close) || Number(item.ltp) || 0,
          volume: Number(item.volume) || 0,
          turnover: Number(item.amount) || ((Number(item.volume) || 0) * (Number(item.close) || 0))
        })).filter(c => c.time && /^\\d{4}-\\d{2}-\\d{2}$/.test(c.time));

        if (mapped.length) {
          window.CLOUD_CANDLES_CACHE[sym] = mapped;
          if (typeof HIST !== 'undefined') {
            HIST[sym] = HIST[sym] || {};
            mapped.forEach(c => {
              HIST[sym][c.time] = [c.open, c.high, c.low, c.close, c.volume];
            });
          }
          return mapped;
        }
      }
    }
  } catch (err) {
    console.warn('[Cloud Candles] Notice fetching candles:', err.message);
  }`;

if (html.includes(oldFetchCloudCandles)) {
  html = html.replace(oldFetchCloudCandles, newFetchCloudCandles);
  console.log('4. Updated fetchCloudCandles with file:/// support and Chukul direct fallback');
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Successfully updated index.html with 100% authentic Nov 3 and Nov 4 official data!');
