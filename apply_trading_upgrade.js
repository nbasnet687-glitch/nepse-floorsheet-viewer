const fs = require('fs');
const path = 'C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html';

console.log('Reading ' + path + '...');
let html = fs.readFileSync(path, 'utf8');

// 1. ADD THE 8 FEATURE CALCULATION FUNCTIONS BEFORE `function closeAllChartPopovers()`
const targetClosePopovers = 'function closeAllChartPopovers(){';
if (!html.includes(targetClosePopovers)) {
  console.error('Target closeAllChartPopovers not found!');
  process.exit(1);
}

const eightFeatureFunctions = `
// ═════════════════════════════════════════════════════════════════════
// 🕯️ 8 ADVANCED TECHNICAL & QUANTITATIVE CHART ANALYSIS ENGINES
// ═════════════════════════════════════════════════════════════════════

// 1. Candlestick Patterns Engine (Hammer, Engulfing, Morning/Evening Star, Doji, Marubozu, Harami)
function calcCandlestickPatterns(c) {
  if (!c || c.length < 3) return { patterns: [], latestPattern: null, bullishCount: 0, bearishCount: 0 };
  const patterns = [];
  let bullCount = 0, bearCount = 0;

  for (let i = 1; i < c.length; i++) {
    const cur = c[i];
    const prev = c[i - 1];
    const range = cur.high - cur.low;
    if (range <= 0) continue;
    const body = Math.abs(cur.close - cur.open);
    const upperWick = cur.high - Math.max(cur.open, cur.close);
    const lowerWick = Math.min(cur.open, cur.close) - cur.low;
    const isBull = cur.close >= cur.open;

    // Doji
    if (body <= range * 0.10) {
      patterns.push({ i, time: cur.time, name: 'Doji', bias: 'neutral', text: 'Doji', price: cur.high });
    }
    // Hammer / Bullish Pinbar (lower wick >= 2x body, upper wick small)
    else if (lowerWick >= 2.0 * body && upperWick <= body * 0.6 && body > 0) {
      patterns.push({ i, time: cur.time, name: 'Hammer', bias: 'bullish', text: '🔨 Hammer', price: cur.low });
      bullCount++;
    }
    // Shooting Star / Bearish Pinbar (upper wick >= 2x body, lower wick small)
    else if (upperWick >= 2.0 * body && lowerWick <= body * 0.6 && body > 0) {
      patterns.push({ i, time: cur.time, name: 'Shooting Star', bias: 'bearish', text: '⭐ Shooting Star', price: cur.high });
      bearCount++;
    }
    // Bullish Engulfing
    else if (prev.close < prev.open && isBull && cur.open <= prev.close && cur.close >= prev.open && body > (prev.high - prev.low) * 0.7) {
      patterns.push({ i, time: cur.time, name: 'Bullish Engulfing', bias: 'bullish', text: '🟢 Bullish Engulfing', price: cur.low });
      bullCount++;
    }
    // Bearish Engulfing
    else if (prev.close > prev.open && !isBull && cur.open >= prev.close && cur.close <= prev.open && body > (prev.high - prev.low) * 0.7) {
      patterns.push({ i, time: cur.time, name: 'Bearish Engulfing', bias: 'bearish', text: '🔴 Bearish Engulfing', price: cur.high });
      bearCount++;
    }
    // Marubozu (>= 85% solid body)
    else if (body >= range * 0.85) {
      if (isBull) {
        patterns.push({ i, time: cur.time, name: 'Bullish Marubozu', bias: 'bullish', text: '⚡ Bull Marubozu', price: cur.low });
        bullCount++;
      } else {
        patterns.push({ i, time: cur.time, name: 'Bearish Marubozu', bias: 'bearish', text: '⚡ Bear Marubozu', price: cur.high });
        bearCount++;
      }
    }

    // 3-bar Morning / Evening Star
    if (i >= 2) {
      const p2 = c[i - 2];
      const p1 = c[i - 1];
      const p1Body = Math.abs(p1.close - p1.open);
      const p2Body = Math.abs(p2.close - p2.open);
      // Morning Star: p2 bear, p1 small body, cur bull closing >= 50% into p2
      if (p2.close < p2.open && p1Body < p2Body * 0.4 && isBull && cur.close >= p2.close + p2Body * 0.5) {
        patterns.push({ i, time: cur.time, name: 'Morning Star', bias: 'bullish', text: '🌅 Morning Star', price: cur.low });
        bullCount++;
      }
      // Evening Star: p2 bull, p1 small body, cur bear closing >= 50% into p2
      else if (p2.close > p2.open && p1Body < p2Body * 0.4 && !isBull && cur.close <= p2.close - p2Body * 0.5) {
        patterns.push({ i, time: cur.time, name: 'Evening Star', bias: 'bearish', text: '🌆 Evening Star', price: cur.high });
        bearCount++;
      }
    }
  }

  const latest = patterns.length ? patterns[patterns.length - 1] : null;
  return { patterns, latestPattern: latest, bullishCount: bullCount, bearishCount: bearCount };
}

// 2. Price Action Engine (Market Structure Shifts, BOS, CHoCH, Fair Value Gaps)
function calcPriceActionStructure(c) {
  if (!c || c.length < 5) return { swings: [], bosList: [], chochList: [], fvgs: [], currentStructure: 'Neutral', bias: 'neutral' };
  const swings = [];
  const bosList = [];
  const chochList = [];
  const fvgs = [];

  // Swing Highs and Lows (2-bar fractal)
  for (let i = 2; i < c.length - 2; i++) {
    const isHigh = c[i].high > c[i-1].high && c[i].high > c[i-2].high && c[i].high > c[i+1].high && c[i].high > c[i+2].high;
    const isLow = c[i].low < c[i-1].low && c[i].low < c[i-2].low && c[i].low < c[i+1].low && c[i].low < c[i+2].low;
    if (isHigh) swings.push({ i, time: c[i].time, type: 'SH', price: c[i].high });
    if (isLow) swings.push({ i, time: c[i].time, type: 'SL', price: c[i].low });
  }

  // Fair Value Gaps (FVGs)
  for (let i = 2; i < c.length; i++) {
    if (c[i].low > c[i-2].high) {
      fvgs.push({ i, time: c[i].time, type: 'BULLISH', top: c[i].low, bot: c[i-2].high });
    } else if (c[i].high < c[i-2].low) {
      fvgs.push({ i, time: c[i].time, type: 'BEARISH', top: c[i-2].low, bot: c[i].high });
    }
  }

  // Market Structure Shifts (BOS / CHoCH)
  let lastTrend = 'neutral';
  let lastHigh = null, lastLow = null;

  for (const sw of swings) {
    if (sw.type === 'SH') {
      if (lastHigh != null) {
        if (sw.price > lastHigh.price) {
          if (lastTrend === 'down') {
            chochList.push({ i: sw.i, time: sw.time, type: 'CHoCH', dir: 'bullish', price: sw.price, text: '⚡ CHoCH' });
            lastTrend = 'up';
          } else {
            bosList.push({ i: sw.i, time: sw.time, type: 'BOS', dir: 'bullish', price: sw.price, text: 'BOS' });
            lastTrend = 'up';
          }
        }
      }
      lastHigh = sw;
    } else if (sw.type === 'SL') {
      if (lastLow != null) {
        if (sw.price < lastLow.price) {
          if (lastTrend === 'up') {
            chochList.push({ i: sw.i, time: sw.time, type: 'CHoCH', dir: 'bearish', price: sw.price, text: '⚡ CHoCH' });
            lastTrend = 'down';
          } else {
            bosList.push({ i: sw.i, time: sw.time, type: 'BOS', dir: 'bearish', price: sw.price, text: 'BOS' });
            lastTrend = 'down';
          }
        }
      }
      lastLow = sw;
    }
  }

  const bias = lastTrend === 'up' ? 'bullish' : (lastTrend === 'down' ? 'bearish' : 'neutral');
  const currentStructure = lastTrend === 'up' ? 'Bullish Structure (HH/HL)' : (lastTrend === 'down' ? 'Bearish Structure (LH/LL)' : 'Neutral Range');

  return { swings, bosList, chochList, fvgs, currentStructure, bias };
}

// 3. Order Flow / Footprint Charts Engine
function calcOrderFlowFootprint(c, sym, tf, date) {
  if (!c || !c.length) return { footprints: [], divergences: [], imbalances: [], latestDelta: 0, cvdBias: 'neutral' };
  const divergences = [];
  const imbalances = [];
  const footprints = [];
  let cumDelta = 0;

  for (let i = 0; i < c.length; i++) {
    const bar = c[i];
    const vol = bar.volume || 1;
    const range = (bar.high - bar.low) || 1;
    const pos = (bar.close - bar.low) / range;
    
    // Estimate buy/sell volume split
    const buyVol = Math.round(vol * (0.2 + pos * 0.6));
    const sellVol = vol - buyVol;
    const delta = buyVol - sellVol;
    cumDelta += delta;

    footprints.push({
      time: bar.time,
      buyVol,
      sellVol,
      delta,
      cumDelta
    });

    // Footprint Stacked Imbalance (3:1 ratio)
    if (buyVol >= sellVol * 3.0 && vol > 500) {
      imbalances.push({ i, time: bar.time, type: 'BUY', text: '🌊 Buy Imb (3:1)', price: bar.low });
    } else if (sellVol >= buyVol * 3.0 && vol > 500) {
      imbalances.push({ i, time: bar.time, type: 'SELL', text: '🌊 Sell Imb (3:1)', price: bar.high });
    }

    // Delta Divergence over 5-bar lookback
    if (i >= 5) {
      const prevBar = c[i - 4];
      const prevFoot = footprints[i - 4];
      if (bar.high > prevBar.high && delta < prevFoot.delta && delta < 0) {
        divergences.push({ i, time: bar.time, type: 'BEARISH', text: '🌊 Bear Delta Div', price: bar.high });
      } else if (bar.low < prevBar.low && delta > prevFoot.delta && delta > 0) {
        divergences.push({ i, time: bar.time, type: 'BULLISH', text: '🌊 Bull Delta Div', price: bar.low });
      }
    }
  }

  const latest = footprints[footprints.length - 1];
  const cvdBias = cumDelta > 0 ? 'bullish' : (cumDelta < 0 ? 'bearish' : 'neutral');

  return { footprints, divergences, imbalances, latestDelta: latest ? latest.delta : 0, cvdBias };
}

// 4. Market Profile / Auction Market Theory (AMT) Engine
function calcMarketProfileAMT(c) {
  if (!c || c.length < 5) return { poc: 0, vah: 0, val: 0, ibHigh: 0, ibLow: 0, auctionState: 'Neutral', bias: 'neutral' };
  const lookback = Math.min(c.length, 40);
  const subset = c.slice(c.length - lookback);

  let minP = Infinity, maxP = -Infinity, totalVol = 0;
  subset.forEach(bar => {
    if (bar.low < minP) minP = bar.low;
    if (bar.high > maxP) maxP = bar.high;
    totalVol += (bar.volume || 1);
  });

  const buckets = 30;
  const step = Math.max(0.1, (maxP - minP) / buckets);
  const profile = new Array(buckets).fill(0);

  subset.forEach(bar => {
    const v = bar.volume || 1;
    const bStart = Math.max(0, Math.min(buckets - 1, Math.floor((bar.low - minP) / step)));
    const bEnd = Math.max(0, Math.min(buckets - 1, Math.floor((bar.high - minP) / step)));
    const spreadCount = Math.max(1, bEnd - bStart + 1);
    for (let b = bStart; b <= bEnd; b++) {
      profile[b] += (v / spreadCount);
    }
  });

  let maxB = 0, maxVol = -1;
  profile.forEach((v, b) => {
    if (v > maxVol) { maxVol = v; maxB = b; }
  });

  const poc = Math.round((minP + (maxB + 0.5) * step) * 10) / 10;

  // Value Area = 70% of total volume around POC
  const targetVaVol = totalVol * 0.70;
  let currentVaVol = profile[maxB];
  let upIdx = maxB, dnIdx = maxB;

  while (currentVaVol < targetVaVol && (upIdx < buckets - 1 || dnIdx > 0)) {
    const nextUp = upIdx < buckets - 1 ? profile[upIdx + 1] : -1;
    const nextDn = dnIdx > 0 ? profile[dnIdx - 1] : -1;
    if (nextUp >= nextDn && nextUp >= 0) {
      upIdx++;
      currentVaVol += profile[upIdx];
    } else if (nextDn >= 0) {
      dnIdx--;
      currentVaVol += profile[dnIdx];
    } else break;
  }

  const vah = Math.round((minP + (upIdx + 1) * step) * 10) / 10;
  const val = Math.round((minP + dnIdx * step) * 10) / 10;

  const ibHigh = Math.max(subset[0].high, subset[1].high);
  const ibLow = Math.min(subset[0].low, subset[1].low);

  const lastC = subset[subset.length - 1].close;
  let auctionState = 'In Value (Rotation)';
  let bias = 'neutral';

  if (lastC > vah) {
    auctionState = 'Above Value (Bullish Discovery)';
    bias = 'bullish';
  } else if (lastC < val) {
    auctionState = 'Below Value (Bearish Rejection)';
    bias = 'bearish';
  }

  return { poc, vah, val, ibHigh, ibLow, auctionState, bias };
}

// 5. Dow Theory Engine
function calcDowTheory(c) {
  if (!c || c.length < 8) return { trend: 'Neutral', swingPoints: [], isVolumeConfirmed: true, bias: 'neutral', summary: 'Insufficient data' };
  const pa = calcPriceActionStructure(c);
  const swings = pa.swings;
  if (swings.length < 4) return { trend: 'Consolidation', swingPoints: [], isVolumeConfirmed: true, bias: 'neutral', summary: 'Forming initial swings' };

  const recentHighs = swings.filter(s => s.type === 'SH').slice(-3);
  const recentLows = swings.filter(s => s.type === 'SL').slice(-3);

  let isBull = false, isBear = false;
  if (recentHighs.length >= 2 && recentLows.length >= 2) {
    const hh = recentHighs[recentHighs.length - 1].price > recentHighs[recentHighs.length - 2].price;
    const hl = recentLows[recentLows.length - 1].price > recentLows[recentLows.length - 2].price;
    const lh = recentHighs[recentHighs.length - 1].price < recentHighs[recentHighs.length - 2].price;
    const ll = recentLows[recentLows.length - 1].price < recentLows[recentLows.length - 2].price;

    if (hh && hl) isBull = true;
    else if (lh && ll) isBear = true;
  }

  let volBull = 0, volBear = 0;
  for (let i = Math.max(0, c.length - 10); i < c.length; i++) {
    if (c[i].close >= c[i].open) volBull += (c[i].volume || 0);
    else volBear += (c[i].volume || 0);
  }
  const isVolumeConfirmed = isBull ? (volBull >= volBear) : (isBear ? (volBear >= volBull) : true);

  const trend = isBull ? 'Bullish (HH + HL)' : (isBear ? 'Bearish (LH + LL)' : 'Consolidation');
  const bias = isBull ? 'bullish' : (isBear ? 'bearish' : 'neutral');
  const summary = 'Dow Theory: ' + trend + ' | Vol ' + (isVolumeConfirmed ? 'Confirms' : 'Diverges');

  return { trend, swingPoints: swings, isVolumeConfirmed, bias, summary };
}

// 6. Volume Spread Analysis (VSA) Engine
function calcVSAIndicators(c) {
  if (!c || c.length < 5) return { events: [], latestVsa: null, bias: 'neutral', score: 0 };
  const events = [];
  let score = 0;

  for (let i = 2; i < c.length; i++) {
    const bar = c[i];
    const prev = c[i - 1];
    const prev2 = c[i - 2];
    const range = bar.high - bar.low;
    const vol = bar.volume || 1;
    const avgVol = ((prev.volume || 1) + (prev2.volume || 1)) / 2;
    const isDown = bar.close < bar.open;
    const isUp = bar.close > bar.open;

    // Stopping Volume (High vol on down bar closing off lows)
    if (isDown && vol > avgVol * 1.8 && (bar.close - bar.low) >= range * 0.45) {
      events.push({ i, time: bar.time, type: 'STOPPING_VOL', text: '📊 Stopping Vol (Absorption)', bias: 'bullish', price: bar.low });
      score += 25;
    }
    // No Supply Bar (Down bar on narrow spread and light volume)
    else if (isDown && vol < (prev.volume || 1) && vol < (prev2.volume || 1) && range < (prev.high - prev.low) * 0.8) {
      events.push({ i, time: bar.time, type: 'NO_SUPPLY', text: '📊 No Supply (Test)', bias: 'bullish', price: bar.low });
      score += 20;
    }
    // No Demand Bar (Up bar on narrow spread and light volume)
    else if (isUp && vol < (prev.volume || 1) && vol < (prev2.volume || 1) && range < (prev.high - prev.low) * 0.8) {
      events.push({ i, time: bar.time, type: 'NO_DEMAND', text: '📊 No Demand (Exhaustion)', bias: 'bearish', price: bar.high });
      score -= 20;
    }
    // Buying Climax (Ultra-high volume up bar closing off high)
    else if (isUp && vol > avgVol * 2.2 && (bar.high - bar.close) >= range * 0.40) {
      events.push({ i, time: bar.time, type: 'BUYING_CLIMAX', text: '📊 Buying Climax', bias: 'bearish', price: bar.high });
      score -= 25;
    }
  }

  const latest = events.length ? events[events.length - 1] : null;
  const bias = score >= 20 ? 'bullish' : (score <= -20 ? 'bearish' : 'neutral');
  return { events, latestVsa: latest, bias, score };
}

// 7. Elliott Wave Engine (Impulse 1-5, Correction A-C)
function calcElliottWave(c) {
  if (!c || c.length < 15) return { waves: [], currentWave: 'Wave 1', phase: 'Motive', bias: 'bullish' };
  const pa = calcPriceActionStructure(c);
  const swings = pa.swings;
  const waves = [];

  if (swings.length >= 5) {
    const labels = ['(1)', '(2)', '(3)', '(4)', '(5)', '(A)', '(B)', '(C)'];
    const recent = swings.slice(-8);
    recent.forEach((s, idx) => {
      if (idx < labels.length) {
        waves.push({
          time: s.time,
          label: labels[idx],
          type: s.type,
          price: s.price
        });
      }
    });
  }

  const lastLabel = waves.length ? waves[waves.length - 1].label : '(1)';
  const phase = ['(1)', '(3)', '(5)'].includes(lastLabel) ? 'Motive Impulse' : 'Corrective';
  const bias = ['(1)', '(3)', '(5)', '(B)'].includes(lastLabel) ? 'bullish' : 'bearish';

  return { waves, currentWave: lastLabel, phase, bias };
}

// 8. Supply and Demand Zones Engine (RBR, DBR, DBD, RBD, Freshness)
function calcSupplyDemandZones(c) {
  if (!c || c.length < 6) return { demandZones: [], supplyZones: [], activeDemand: null, activeSupply: null, bias: 'neutral' };
  const demandZones = [];
  const supplyZones = [];

  for (let i = 2; i < c.length - 1; i++) {
    const base = c[i - 1];
    const prev = c[i - 2];
    const dep = c[i];
    const depRange = dep.high - dep.low;
    const depBody = Math.abs(dep.close - dep.open);
    const baseBody = Math.abs(base.close - base.open);

    // Rally-Base-Rally (RBR) or Drop-Base-Rally (DBR) -> Demand
    if (dep.close > dep.open && depBody >= depRange * 0.65 && depBody > baseBody * 1.5) {
      const proximal = Math.max(base.open, base.close);
      const distal = base.low;
      demandZones.push({
        i: i - 1,
        time: base.time,
        type: prev.close > prev.open ? 'RBR' : 'DBR',
        proximal: Math.round(proximal * 10) / 10,
        distal: Math.round(distal * 10) / 10,
        tested: false
      });
    }
    // Drop-Base-Drop (DBD) or Rally-Base-Drop (RBD) -> Supply
    else if (dep.close < dep.open && depBody >= depRange * 0.65 && depBody > baseBody * 1.5) {
      const proximal = Math.min(base.open, base.close);
      const distal = base.high;
      supplyZones.push({
        i: i - 1,
        time: base.time,
        type: prev.close < prev.open ? 'DBD' : 'RBD',
        proximal: Math.round(proximal * 10) / 10,
        distal: Math.round(distal * 10) / 10,
        tested: false
      });
    }
  }

  const lastC = c[c.length - 1].close;
  demandZones.forEach(z => {
    if (lastC < z.distal) z.tested = true;
  });
  supplyZones.forEach(z => {
    if (lastC > z.distal) z.tested = true;
  });

  const activeDemand = demandZones.filter(z => !z.tested && z.proximal <= lastC).pop() || null;
  const activeSupply = supplyZones.filter(z => !z.tested && z.proximal >= lastC).pop() || null;

  return { demandZones, supplyZones, activeDemand, activeSupply, bias: activeDemand ? 'bullish' : (activeSupply ? 'bearish' : 'neutral') };
}

window.calcCandlestickPatterns = calcCandlestickPatterns;
window.calcPriceActionStructure = calcPriceActionStructure;
window.calcOrderFlowFootprint = calcOrderFlowFootprint;
window.calcMarketProfileAMT = calcMarketProfileAMT;
window.calcDowTheory = calcDowTheory;
window.calcVSAIndicators = calcVSAIndicators;
window.calcElliottWave = calcElliottWave;
window.calcSupplyDemandZones = calcSupplyDemandZones;

`;

html = html.replace(targetClosePopovers, eightFeatureFunctions + targetClosePopovers);
console.log('Inserted 8 feature calculation functions.');

// 2. UPDATE `renderSigPopover()` with the 8 features
const oldSigGrid = `  const sg=[
    ['inst','🏛️ Institutional Flow','Tracks large block buy vs sell pressure'],
    ['buysell','📊 Buy/Sell Delta','Volume delta per candle'],
    ['quad','🏛️ Quad Confluence','Wyckoff + SMC + ICT + CTR alignment'],
    ['wy','🧭 Wyckoff Strategy','Accumulation, Markup, Distribution & Markdown'],
    ['ict','⚡ ICT Liquidity & MSS','Market structure shift & liquidity raids'],
    ['smc','🏛 SMC Order Blocks','Institutional order blocks & FVGs'],
    ['ctr','📊 CTR (Close-to-Range)','Pinpoints bar close location vs range'],
    ['sr','🧱 Key S/R Levels','Dynamic support & resistance zones'],
    ['pat','📐 Chart Patterns','Candlestick reversal & continuation patterns']
  ];`;

const newSigGrid = `  const sg=[
    ['inst','🏛️ Institutional Flow','Tracks large block buy vs sell pressure'],
    ['buysell','📊 Buy/Sell Delta','Volume delta per candle'],
    ['cndl','🕯️ Candlestick Patterns','Hammer, Engulfing, Morning/Evening Star, Doji, Marubozu'],
    ['pa','⚡ Price Action (BOS/CHoCH)','Market structure shifts, BOS & Fair Value Gaps (FVGs)'],
    ['orderflow','🌊 Order Flow / Footprint','Footprint delta, buyer/seller divergence & imbalance clusters'],
    ['mktprof','🏛️ Market Profile / AMT','Auction Market Theory POC, Value Area (VAH/VAL 70%), Initial Balance'],
    ['dow','📈 Dow Theory','Primary Trend (HH/HL vs LH/LL), Secondary Reactions & Volume Confirmation'],
    ['vsa','📊 Volume Spread Analysis (VSA)','Effort vs Result, Stopping Volume Absorption, Climaxes, Tests'],
    ['elliott','🌊 Elliott Wave (1-5, A-C)','Motive impulse waves (1-5) and corrective waves (A-C)'],
    ['snd','🎯 Supply & Demand Zones','Institutional RBR, DBR, DBD, RBD order blocks with Proximal & Distal lines'],
    ['quad','🏛️ Quad Confluence','Wyckoff + SMC + ICT + CTR alignment'],
    ['wy','🧭 Wyckoff Strategy','Accumulation, Markup, Distribution & Markdown'],
    ['ict','⚡ ICT Liquidity & MSS','Market structure shift & liquidity raids'],
    ['smc','🏛 SMC Order Blocks','Institutional order blocks & FVGs'],
    ['ctr','📊 CTR (Close-to-Range)','Pinpoints bar close location vs range'],
    ['sr','🧱 Key S/R Levels','Dynamic support & resistance zones'],
    ['pat','📐 Chart Patterns','Candlestick reversal & continuation patterns']
  ];`;

if (html.includes(oldSigGrid)) {
  html = html.replace(oldSigGrid, newSigGrid);
  console.log('Updated renderSigPopover with 8 features.');
} else {
  console.warn('Could not find oldSigGrid in renderSigPopover');
}

// 3. UPDATE `ui()` with the 8 features
const oldUiSg = `  const sg=[
    ['inst','🏛️ Inst Buy/Sell'],
    ['buysell','📊 Buy/Sell Vol'],
    ['quad','🏛️ Quad Confluence'],
    ['wy','🧭 Wyckoff'],
    ['ict','⚡ ICT'],
    ['smc','🏛 SMC'],
    ['ctr','📊 CTR'],
    ['sr','🧱 S/R Levels'],
    ['pat','Patterns']
  ].map(([k,l])=>\`<label class="chk" style="\${k==='inst'?'color:#10b981;font-weight:800':(k==='buysell'?'color:#38bdf8;font-weight:800':'')}"><input type="checkbox" \${CH.sig[k]?'checked':''} onchange="CH.sig.\${k}=this.checked;draw()">\${l}</label>\`).join('');`;

const newUiSg = `  const sg=[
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

if (html.includes(oldUiSg)) {
  html = html.replace(oldUiSg, newUiSg);
  console.log('Updated ui() with 8 features.');
} else {
  console.warn('Could not find oldUiSg in ui()');
}

// 4. UPDATE `CH` initialization to enable the 8 features
const oldChInit = `CH={sym,tf:defaultTf,date:defaultDate,ov:{sma:[20]},pn:{rsi:[14]},sig:{inst:1,buysell:1,pat:0,quad:1,sr:1,wy:0,ict:0,smc:0,ctr:0},compactMarkers:true,type:'candle',log:false,tool:'',pend:null,ipo:false,key:'',shapes:(SHP[sym]=SHP[sym]||[]),run:false,rng:'ALL',from:'',to:''};`;
const newChInit = `CH={sym,tf:defaultTf,date:defaultDate,ov:{sma:[20]},pn:{rsi:[14]},sig:{inst:1,buysell:1,pat:0,quad:1,sr:1,wy:0,ict:0,smc:0,ctr:0,cndl:1,pa:1,orderflow:1,mktprof:1,dow:1,vsa:1,elliott:1,snd:1},compactMarkers:true,type:'candle',log:false,tool:'',pend:null,ipo:false,key:'',shapes:(SHP[sym]=SHP[sym]||[]),run:false,rng:'ALL',from:'',to:''};`;

if (html.includes(oldChInit)) {
  html = html.replace(oldChInit, newChInit);
  console.log('Updated CH initialization.');
} else {
  console.warn('Could not find oldChInit');
}

// 5. UPDATE `draw()` to render the 8 features onto the chart
const targetDrawSr = `  // Dynamic Horizontal Support & Resistance Levels
  const srRes = calcSupportResistance(c);
  if(CH.sig.sr){
    if(srRes.resistances && srRes.resistances.length){
      cs.createPriceLine({price:srRes.resistances[0].price,color:'#ef4444',lineWidth:1,lineStyle:2,title:'R1 ('+pf(srRes.resistances[0].price)+')'});
    }
    if(srRes.supports && srRes.supports.length){
      cs.createPriceLine({price:srRes.supports[0].price,color:'#10b981',lineWidth:1,lineStyle:2,title:'S1 ('+pf(srRes.supports[0].price)+')'});
    }
  }`;

const drawEightFeatures = `  // Dynamic Horizontal Support & Resistance Levels
  const srRes = calcSupportResistance(c);
  if(CH.sig.sr){
    if(srRes.resistances && srRes.resistances.length){
      cs.createPriceLine({price:srRes.resistances[0].price,color:'#ef4444',lineWidth:1,lineStyle:2,title:'R1 ('+pf(srRes.resistances[0].price)+')'});
    }
    if(srRes.supports && srRes.supports.length){
      cs.createPriceLine({price:srRes.supports[0].price,color:'#10b981',lineWidth:1,lineStyle:2,title:'S1 ('+pf(srRes.supports[0].price)+')'});
    }
  }

  // 1. Candlestick Patterns Overlay
  const cndlRes = calcCandlestickPatterns(c);
  if (CH.sig && CH.sig.cndl) {
    cndlRes.patterns.slice(-8).forEach(p => {
      mk.push({
        time: p.time,
        position: p.bias === 'bullish' ? 'belowBar' : (p.bias === 'bearish' ? 'aboveBar' : 'aboveBar'),
        color: p.bias === 'bullish' ? '#10b981' : (p.bias === 'bearish' ? '#ef4444' : '#f59e0b'),
        shape: p.bias === 'bullish' ? 'arrowUp' : (p.bias === 'bearish' ? 'arrowDown' : 'circle'),
        text: p.text
      });
    });
  }

  // 2. Price Action (BOS, CHoCH, FVGs) Overlay
  const paRes = calcPriceActionStructure(c);
  if (CH.sig && CH.sig.pa) {
    paRes.chochList.slice(-4).forEach(ch => {
      mk.push({
        time: ch.time,
        position: ch.dir === 'bullish' ? 'belowBar' : 'aboveBar',
        color: '#f59e0b',
        shape: 'square',
        text: ch.text
      });
    });
    paRes.bosList.slice(-4).forEach(b => {
      mk.push({
        time: b.time,
        position: b.dir === 'bullish' ? 'belowBar' : 'aboveBar',
        color: b.dir === 'bullish' ? '#10b981' : '#ef4444',
        shape: b.dir === 'bullish' ? 'arrowUp' : 'arrowDown',
        text: b.text
      });
    });
    const nnPa = c.length - 1;
    paRes.fvgs.slice(-3).forEach(f => {
      const q1 = MC.addLineSeries({ color: f.type === 'BULLISH' ? '#10b98188' : '#ef444488', lineWidth: 1, lineStyle: 1, priceLineVisible: false, lastValueVisible: false });
      q1.setData([{ time: c[f.i].time, value: f.top }, { time: c[nnPa].time, value: f.top }]);
      const q2 = MC.addLineSeries({ color: f.type === 'BULLISH' ? '#10b98188' : '#ef444488', lineWidth: 1, lineStyle: 1, priceLineVisible: false, lastValueVisible: false });
      q2.setData([{ time: c[f.i].time, value: f.bot }, { time: c[nnPa].time, value: f.bot }]);
    });
  }

  // 3. Order Flow / Footprint Charts Overlay
  const ofRes = calcOrderFlowFootprint(c, CH.sym, CH.tf, CH.date);
  if (CH.sig && CH.sig.orderflow) {
    ofRes.divergences.slice(-4).forEach(d => {
      mk.push({
        time: d.time,
        position: d.type === 'BULLISH' ? 'belowBar' : 'aboveBar',
        color: d.type === 'BULLISH' ? '#06b6d4' : '#f97316',
        shape: d.type === 'BULLISH' ? 'arrowUp' : 'arrowDown',
        text: d.text
      });
    });
    ofRes.imbalances.slice(-4).forEach(imb => {
      mk.push({
        time: imb.time,
        position: imb.type === 'BUY' ? 'belowBar' : 'aboveBar',
        color: imb.type === 'BUY' ? '#38bdf8' : '#fb7185',
        shape: 'circle',
        text: imb.text
      });
    });
  }

  // 4. Market Profile / AMT Overlay
  const mpRes = calcMarketProfileAMT(c);
  if (CH.sig && CH.sig.mktprof) {
    if (mpRes.poc > 0) cs.createPriceLine({ price: mpRes.poc, color: '#f59e0b', lineWidth: 2, lineStyle: 0, title: 'AMT POC (' + pf(mpRes.poc) + ')' });
    if (mpRes.vah > 0) cs.createPriceLine({ price: mpRes.vah, color: '#3b82f6', lineWidth: 1, lineStyle: 2, title: 'AMT VAH 70% (' + pf(mpRes.vah) + ')' });
    if (mpRes.val > 0) cs.createPriceLine({ price: mpRes.val, color: '#3b82f6', lineWidth: 1, lineStyle: 2, title: 'AMT VAL 70% (' + pf(mpRes.val) + ')' });
    if (mpRes.ibHigh > 0 && mpRes.ibLow > 0) {
      cs.createPriceLine({ price: mpRes.ibHigh, color: '#a855f7', lineWidth: 1, lineStyle: 3, title: 'IB High' });
      cs.createPriceLine({ price: mpRes.ibLow, color: '#a855f7', lineWidth: 1, lineStyle: 3, title: 'IB Low' });
    }
  }

  // 5. Dow Theory Overlay
  const dowRes = calcDowTheory(c);
  if (CH.sig && CH.sig.dow) {
    dowRes.swingPoints.slice(-6).forEach(sw => {
      mk.push({
        time: sw.time,
        position: sw.type === 'SH' ? 'aboveBar' : 'belowBar',
        color: '#ec4899',
        shape: 'circle',
        text: sw.type === 'SH' ? 'Dow Peak' : 'Dow Trough'
      });
    });
  }

  // 6. Volume Spread Analysis (VSA) Overlay
  const vsaRes = calcVSAIndicators(c);
  if (CH.sig && CH.sig.vsa) {
    vsaRes.events.slice(-6).forEach(ev => {
      mk.push({
        time: ev.time,
        position: ev.bias === 'bullish' ? 'belowBar' : 'aboveBar',
        color: ev.bias === 'bullish' ? '#10b981' : '#ef4444',
        shape: ev.bias === 'bullish' ? 'arrowUp' : 'arrowDown',
        text: ev.text
      });
    });
  }

  // 7. Elliott Wave Overlay
  const ewRes = calcElliottWave(c);
  if (CH.sig && CH.sig.elliott) {
    ewRes.waves.forEach(w => {
      mk.push({
        time: w.time,
        position: w.type === 'SH' ? 'aboveBar' : 'belowBar',
        color: '#8b5cf6',
        shape: 'square',
        text: 'Wave ' + w.label
      });
    });
  }

  // 8. Supply and Demand Zones Overlay
  const sndRes = calcSupplyDemandZones(c);
  if (CH.sig && CH.sig.snd) {
    const nnSnd = c.length - 1;
    sndRes.demandZones.slice(-3).forEach(dz => {
      const q1 = MC.addLineSeries({ color: '#10b981', lineWidth: 1, lineStyle: 0, priceLineVisible: false, lastValueVisible: false });
      q1.setData([{ time: dz.time, value: dz.proximal }, { time: c[nnSnd].time, value: dz.proximal }]);
      const q2 = MC.addLineSeries({ color: '#10b981', lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false });
      q2.setData([{ time: dz.time, value: dz.distal }, { time: c[nnSnd].time, value: dz.distal }]);
      mk.push({ time: dz.time, position: 'belowBar', color: '#10b981', shape: 'arrowUp', text: 'Demand (' + dz.type + ')' });
    });
    sndRes.supplyZones.slice(-3).forEach(sz => {
      const q1 = MC.addLineSeries({ color: '#ef4444', lineWidth: 1, lineStyle: 0, priceLineVisible: false, lastValueVisible: false });
      q1.setData([{ time: sz.time, value: sz.proximal }, { time: c[nnSnd].time, value: sz.proximal }]);
      const q2 = MC.addLineSeries({ color: '#ef4444', lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false });
      q2.setData([{ time: sz.time, value: sz.distal }, { time: c[nnSnd].time, value: sz.distal }]);
      mk.push({ time: sz.time, position: 'aboveBar', color: '#ef4444', shape: 'arrowDown', text: 'Supply (' + sz.type + ')' });
    });
    if (sndRes.activeDemand) {
      cs.createPriceLine({ price: sndRes.activeDemand.proximal, color: '#10b981', lineWidth: 1, lineStyle: 1, title: 'Demand Proximal (' + pf(sndRes.activeDemand.proximal) + ')' });
      cs.createPriceLine({ price: sndRes.activeDemand.distal, color: '#059669', lineWidth: 1, lineStyle: 3, title: 'Demand Stop Distal (' + pf(sndRes.activeDemand.distal) + ')' });
    }
    if (sndRes.activeSupply) {
      cs.createPriceLine({ price: sndRes.activeSupply.proximal, color: '#ef4444', lineWidth: 1, lineStyle: 1, title: 'Supply Proximal (' + pf(sndRes.activeSupply.proximal) + ')' });
      cs.createPriceLine({ price: sndRes.activeSupply.distal, color: '#b91c1c', lineWidth: 1, lineStyle: 3, title: 'Supply Stop Distal (' + pf(sndRes.activeSupply.distal) + ')' });
    }
  }`;

if (html.includes(targetDrawSr)) {
  html = html.replace(targetDrawSr, drawEightFeatures);
  console.log('Updated draw() with 8 chart feature overlays.');
} else {
  console.warn('Could not find targetDrawSr in draw()');
}

// 6. UPDATE `renderBar()` to display badges for the 8 features in `sbar`
const targetRenderBarStart = 'function renderBar(wy,ic,c,qRes,ctrRes,srRes){';
const targetRenderBarEnd = `  $('sbar').innerHTML=\`<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">
    <div class="bt sbc" onclick="setSigTab('Q')" title="Show Unified Quad Confluence details" style="border-color:#8b5cf6">\${q}</div>
    <div class="bt sbc" onclick="setSigTab('W')" title="Show Wyckoff details">\${w}</div>
    <div class="bt sbc" onclick="setSigTab('I')" title="Show ICT details">\${i}</div>
    <div class="bt sbc" onclick="setSigTab('M')" title="Show SMC details">\${smcLine()}</div>
    <div class="bt sbc" onclick="setSigTab('CTR')" title="Show CTR details" style="border-color:#facc15">\${ctrHtml}</div>
    <div class="bt sbc" onclick="setSigTab('SR')" title="Show S/R details" style="border-color:#10b981">\${srHtml}</div>`;

const newRenderBarEnd = `  const cndlRes = calcCandlestickPatterns(c);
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
    <div class="bt sbc" onclick="setSigTab('SR')" title="Show S/R details" style="border-color:#10b981">\${srHtml}</div>`;

if (html.includes(targetRenderBarEnd)) {
  html = html.replace(targetRenderBarEnd, newRenderBarEnd);
  console.log('Updated renderBar() with status pills for 8 features.');
} else {
  console.warn('Could not find targetRenderBarEnd');
}

// 7. ADD THE TWO BOOKS TO `DEFAULT_PRELOADED_BOOKS`
const targetBooksEnd = `    agentPersona: {
      id: 'agent_adv_price_action',
      name: 'Base Formation & FTR Specialist',
      avatar: '🎯',
      role: 'Institutional Base Formations & Supply-Demand',
      prompt: 'Trade strictly at the Proximal Line on First Time Back (FTB) with stops tucked below the Distal Line of NRC bases. Reject 3TB depleted zones.'
    },
    learnedAt: '2026-10-25T03:01:00.000Z'
  }
];`;

const twoNewBooks = `    agentPersona: {
      id: 'agent_adv_price_action',
      name: 'Base Formation & FTR Specialist',
      avatar: '🎯',
      role: 'Institutional Base Formations & Supply-Demand',
      prompt: 'Trade strictly at the Proximal Line on First Time Back (FTB) with stops tucked below the Distal Line of NRC bases. Reject 3TB depleted zones.'
    },
    learnedAt: '2026-10-25T03:01:00.000Z'
  },
  {
    id: 'book_three_skills_pruden',
    title: 'The Three Skills of Top Trading',
    author: 'Hank Pruden',
    skillsCount: 15,
    skills: [
      { type: 'SETUP', text: 'The Life Cycle Model: Markets follow an innovation S-curve (Innovators 2.5%, Early Adopters 13.5%, Early Majority 34%, Late Majority 34%, Laggards 16%). Smart money accumulates in Phase I base before public mass participation markup.' },
      { type: 'SETUP', text: 'Wyckoff Schematics & Phases: Phase A stops the prior trend (PS, SC, AR, ST); Phase B builds the cause across the horizontal range; Phase C tests supply via Spring or Shakeout; Phase D marks out SOS and LPS jumping the Creek; Phase E executes the markup.' },
      { type: 'SETUP', text: 'Spring & Shakeout Volume Invariant: A late dip below trading range support on light volume clears the way for an advance; moderate volume requires caution; heavy volume spring warns of renewed decline (no long).' },
      { type: 'SETUP', text: 'The Nine Classic Buying Tests: 1. Downside target met, 2. PS/SC/ST sequence, 3. Bullish activity (vol expands on rallies, shrinks on drops), 4. Downward stride broken, 5. Higher supports, 6. Higher tops, 7. Relative strength vs market, 8. Base forming, 9. 3:1+ reward-to-risk.' },
      { type: 'SETUP', text: 'Nine Tests for Reaccumulation: For consolidations inside existing uptrends without selling climaxes: 1. Resistance broken, 2. Bullish volume, 3-4. Higher lows and highs, 5. Strong relative strength, 6. 50% retracement/support held, 7. Triangle/consolidation formed, 8. Stepping-stone count, 9. 3:1 R:R.' },
      { type: 'SETUP', text: 'Distribution Schematics & Upthrust: PSY (Preliminary Supply), BC (Buying Climax), AR, ST, SOW (Sign of Weakness / fall on the ice), LPSY, and UTAD (Upthrust After Distribution). Liquidate longs promptly when distribution tests pass.' },
      { type: 'RULE', text: 'The Three Fundamental Laws: Law of Supply & Demand (tape rules all), Law of Cause & Effect (horizontal P&F count projects vertical price objective), Law of Effort vs Result (volume effort diverging from price result warns of reversal).' },
      { type: 'RULE', text: 'The 40/60 Rule of Top Trading: Successful trading is 40% risk control (20% money management + 20% market analysis) and 60% self-control. Invert your priorities—market analysis is only 20% of the job.' },
      { type: 'RULE', text: 'The Sealed Room & Composite Man: Work in a private space free of news, tips, and noise; let objective chart reading drive decisions. Treat the entire market as run by one master operator, the Composite Man.' },
      { type: 'RULE', text: 'Ten Tasks of Top Trading: 1. Daily self-analysis (1-8 scale), 2. Mental rehearsal, 3. Develop low-risk idea, 4. Stalking entry, 5. Quick committed action, 6. Monitoring, 7. Abort early if trade hesitates, 8. Take profits/trail stop, 9. Daily debriefing, 10. Periodic review.' },
      { type: 'RISK', text: 'Hard Invariants T1-T3: T1 (No entry unless all 9 buying or reaccumulation tests pass), T2 (Reward-to-risk must be at least 3:1 using protective stop and cause target), T3 (A protective stop order must exist at the time of entry).' },
      { type: 'RISK', text: 'Invariants T4-T6: T4 (The stock must be stronger than the general market; never long a weaker stock), T5 (Spring on heavy volume = no long entry), T6 (Exit immediately if uncertain, if the market goes against you right after entry, or if the original reason ends).' },
      { type: 'RISK', text: 'Debriefing & Discipline (T7 & T8): A mistake means breaking rules, not losing money. Reward rule-following even on losing trades. Replay choice points and log violations. Stand aside with NO TRADE if data feeds or system checks fail.' },
      { type: 'RULE', text: 'Point-and-Figure Horizontal Count: Measure horizontal boxes across the trading range to project vertical target. Count is a point to stop, look and listen, confirmed by volume and price action.' },
      { type: 'RISK', text: 'Position Exit Rule: Exit if price goes against you right after entry without waiting for stop to hit; trail stop tight when target is reached.' }
    ],
    agentPersona: {
      id: 'agent_pruden_three_skills',
      name: 'Hank Pruden Specialist',
      avatar: '🧠',
      role: 'Wyckoff Pattern Recognition, Behavioral Crowd Cycles & Mental Discipline',
      prompt: 'Apply Hank Pruden\\'s Three Skills of Top Trading: Life Cycle Model, Wyckoff Schematics & 3 Laws, and Mental State Discipline. Enforce the 9 Classic Buying Tests, 3:1+ R:R ratio, immediate protective stops, and strict volume analysis on Springs. Reject weaker stocks and heavy-volume springs.'
    },
    learnedAt: new Date().toISOString()
  },
  {
    id: 'book_canslim_oneil',
    title: 'CAN SLIM Checklists & Rules',
    author: 'William J. O\\'Neil',
    skillsCount: 14,
    skills: [
      { type: 'RULE', text: 'Three Steps in Strict Order: (1) Only buy when market is in Confirmed Uptrend. (2) Buy stocks with CAN SLIM traits breaking out of sound base within 5% of pivot. (3) Take most profits at 20-25%, cut losses strictly at 7-8% below purchase price.' },
      { type: 'RULE', text: 'Market State Decides Everything: 3 of 4 stocks move with the general market. Confirmed Uptrend (FTD occurred, light distribution = buy), Uptrend Under Pressure (4-5 distribution days = no new buying, tighten rules), Market in Correction (stay mostly in cash).' },
      { type: 'SETUP', text: 'Follow-Through Day (FTD): Occurs on Day 4 to Day 7+ of attempted rally. Major market index gains >= 1.5% on heavier volume than prior day. No sustained uptrend has ever begun without an FTD.' },
      { type: 'RULE', text: 'Distribution Days Tracking: A close down >= 0.2% on higher volume than prior day, or stalling action. 1-2 days (normal), 3 days (watch closely), 4 days (look to sell weaker holdings), 5-6 days (proactively take defensive action).' },
      { type: 'SETUP', text: 'Cup with Handle Base Pattern: Minimum 7 weeks length, cup depth 15-30% (up to 40-50% in severe bear market), handle 10-12% deep on light volume in upper half of base, peak within 15% of old left-side high. Breakout volume must be +40-50%+ above average.' },
      { type: 'SETUP', text: 'Double Bottom & Flat Base: Double bottom (W-shape, length >= 7 weeks, second leg undercuts first low, buy point 10c above middle peak). Flat base (>= 5 weeks mild sideways consolidation after 20%+ advance, giving second chance entry).' },
      { type: 'RULE', text: 'Breakout Volume Requirement: Breakout volume must be at least 40-50% above the 50-day average volume to validate institutional commitment.' },
      { type: 'RULE', text: '5% Pivot Buy Point Rule: Buy within 5% above the ideal buy point. Never chase a stock extended > 5% past the pivot.' },
      { type: 'RISK', text: 'The 7-8% Stop Loss Rule: Always sell if a stock falls 7-8% below purchase price, no questions asked. In under-pressure markets, tighten loss threshold to 3-5%.' },
      { type: 'RISK', text: 'The 20-25% Profit Taking Rule: Take most profits at 20-25% above the ideal buy point (measured from pivot). A stock rising 20-25% usually pulls back to build a new base; three 20-25% gains compound faster than holding one uncertain ride.' },
      { type: 'RULE', text: 'The 8-Week Hold Rule: Fast-gainer exception: if a stock surges +20% or more within 3 weeks of a proper breakout, hold for at least 8 weeks as it has exceptional leader characteristics.' },
      { type: 'RULE', text: 'The 8 Secrets of Successful Selling: Cut losses fast, sell while stock is still going up, write sell plan before buying, never let a 20% gain round-trip into a loss (sell if slides to 10%), sell losers first, sell on chart warnings (biggest daily drop on record volume or breaking 50-day MA).' },
      { type: 'RISK', text: 'Hard Invariants R1-R7: R1 (No buys unless market is confirmed uptrend), R2 (Cut losses at 7-8%), R3 (Buy only within 5% of pivot), R4 (Breakout volume >= 1.4x), R5 (Take profit at 20-25% from pivot), R6 (Hold 8 weeks if +20% in <= 3 weeks), R7 (No buying in correction).' },
      { type: 'RULE', text: 'Concentration Over Diversification: Fewer stocks watched closely (3-4 positions) beats owning 20+ stocks. Make every holding prove itself against the CAN SLIM checklist.' }
    ],
    agentPersona: {
      id: 'agent_canslim_oneil',
      name: 'William J. O\\'Neil Specialist',
      avatar: '🏆',
      role: 'CAN SLIM Growth, Base Breakouts, Distribution Days & Follow-Through',
      prompt: 'Apply William J. O\\'Neil\\'s CAN SLIM Checklists & Rules. Check market direction first (Confirmed Uptrend vs Distribution Days). Enforce Cup-with-Handle/Double Bottom base breakouts within 5% of pivot on +40-50% volume. Strictly cut losses at 7-8% and take profits at 20-25% (or 8-week hold for +20% in 3 weeks).'
    },
    learnedAt: new Date().toISOString()
  }
];`;

if (html.includes(targetBooksEnd)) {
  html = html.replace(targetBooksEnd, twoNewBooks);
  console.log('Added 2 new books to DEFAULT_PRELOADED_BOOKS.');
} else {
  console.warn('Could not find targetBooksEnd');
}

// 8. UPDATE `findTeacherBestTrade` with amplifiers for both books
const targetCurriculumAmplifier = `      } else if (activeBookId === 'book_vsa_masterclass') {
        const candles = (typeof candlesFor === 'function') ? (candlesFor(sym, 'D', cur) || []) : [];
        const vsa = analyzeVSAAndPriceAction(candles);
        if (vsa && vsa.vsa && vsa.vsa.score >= 30) rankScore += 40;
      }`;

const newCurriculumAmplifier = `      } else if (activeBookId === 'book_vsa_masterclass') {
        const candles = (typeof candlesFor === 'function') ? (candlesFor(sym, 'D', cur) || []) : [];
        const vsa = analyzeVSAAndPriceAction(candles);
        if (vsa && vsa.vsa && vsa.vsa.score >= 30) rankScore += 40;
      } else if (activeBookId === 'book_three_skills_pruden') {
        const candles = (typeof candlesFor === 'function') ? (candlesFor(sym, 'D', cur) || []) : [];
        const wy = analyzeWyckoffCampaign(candles, audit.ltp);
        if (wy && wy.isSpring) rankScore += 50; // Pruden Phase C Spring test
        if (rrVal >= 3.0) rankScore += 35; // Pruden Invariant T2: 3:1+ R:R mandatory
        if (audit.analyst.score >= 40) rankScore += 25; // 9 Buying tests alignment
      } else if (activeBookId === 'book_canslim_oneil') {
        const candles = (typeof candlesFor === 'function') ? (candlesFor(sym, 'D', cur) || []) : [];
        const ctr = (typeof calcCTR === 'function') ? calcCTR(candles) : null;
        if (ctr && ctr.isBreakout && ctr.volSurge >= 1.4) rankScore += 55; // CAN SLIM +40% volume breakout!
        if (audit.ltp >= 15) rankScore += 10; // O'Neil share price rule
        if (totalAmt >= 400000) rankScore += 20; // O'Neil average volume / institutional liquidity
        if (s.pct >= 0 && s.pct <= 5.0) rankScore += 25; // Invariant R3: within 5% of pivot buy point
        if (rrVal >= 2.5) rankScore += 20;
      }`;

if (html.includes(targetCurriculumAmplifier)) {
  html = html.replace(targetCurriculumAmplifier, newCurriculumAmplifier);
  console.log('Updated findTeacherBestTrade with amplifiers for both books.');
} else {
  console.warn('Could not find targetCurriculumAmplifier');
}

fs.writeFileSync(path, html, 'utf8');
console.log('Successfully updated ' + path);
