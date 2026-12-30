'use strict';

/**
 * Naasa Securities Complete Technical Workshop Strategy Engine (All 4 PDFs)
 * =========================================================================
 * Implements all 9 institutional trading strategies across:
 *   1. InhouseWorkShopDay1.pdf  -> Candlestick Reversals + Momentum/Base/ERC/NRC/Gap
 *   2. InhouseWorkshop-day2.pdf -> Order Blocks (OB+FVG), Relative Strength (RS), Chart Patterns & VCP
 *   3. Module_3_-_VSA_Basic.pdf -> VSA Effort vs Result + Commitment Matrix
 *   4. Module_4_Combined.pdf    -> Flag Limit Zone (FLZ), Fail to Return (FTR/PAZ), CAPS, CAN CAN + 8 Odd Enhancers
 */

const canCanDetector = require('./cancan_detector');
const bookStrategies = require('./book_strategies');

function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

function normalizeCandles(raw) {
  return (Array.isArray(raw) ? raw : []).map(x => ({
    date: String(x.time || x.date || ''),
    o: Number(x.open ?? x.o ?? 0),
    h: Number(x.high ?? x.h ?? 0),
    l: Number(x.low ?? x.l ?? 0),
    c: Number(x.close ?? x.c ?? 0),
    v: Number(x.volume ?? x.v ?? 0)
  })).filter(x => x.c > 0 && x.h >= x.l);
}

// Helper: Candle Categorization (Day 1 PDF, Pages 145–153)
function classifyCandle(b, avgSpread) {
  const spread = Math.max(0.01, b.h - b.l);
  const body = Math.abs(b.c - b.o);
  const bodyRatio = body / spread;
  const isMomentum = bodyRatio > 0.5;
  const isBase = bodyRatio <= 0.5;
  const isERC = avgSpread > 0 && spread >= avgSpread * 1.55;
  const isNRC = avgSpread > 0 && spread <= avgSpread * 0.65;
  const dir = b.c >= b.o ? 'BULL' : 'BEAR';
  return { spread, body, bodyRatio: r2(bodyRatio), isMomentum, isBase, isERC, isNRC, dir };
}

// ── STRATEGY 1: Candlestick Reversals + Momentum/Base/ERC/NRC/Gap (Day 1 PDF) ──
function detectDay1Candlesticks(bars) {
  if (bars.length < 15) return null;
  const n = bars.length;
  const last = bars[n - 1];
  const prev = bars[n - 2];
  const prev2 = bars[n - 3];
  const avgSpread = bars.slice(-20, -1).reduce((s, b) => s + Math.max(0.01, b.h - b.l), 0) / 19;
  const c0 = classifyCandle(last, avgSpread);
  const c1 = classifyCandle(prev, avgSpread);
  const c2 = classifyCandle(prev2, avgSpread);

  const upperWick = last.h - Math.max(last.o, last.c);
  const lowerWick = Math.min(last.o, last.c) - last.l;
  const recentDown = prev.c < bars[n - 6].c * 0.985;
  const recentUp = prev.c > bars[n - 6].c * 1.015;

  const hits = [];
  // Morning Star (3-candle bullish reversal)
  if (c2.dir === 'BEAR' && c2.body > avgSpread * 0.55 && c1.body < avgSpread * 0.45 &&
      c0.dir === 'BULL' && last.c >= (prev2.o + prev2.c) / 2 && recentDown) {
    hits.push({ name: 'Morning Star', bias: 'BUY', score: 86, reason: '3-candle bullish reversal closing >50% into first bearish bar after pullback.' });
  }
  // Evening Star (3-candle bearish reversal)
  if (c2.dir === 'BULL' && c2.body > avgSpread * 0.55 && c1.body < avgSpread * 0.45 &&
      c0.dir === 'BEAR' && last.c <= (prev2.o + prev2.c) / 2 && recentUp) {
    hits.push({ name: 'Evening Star', bias: 'SELL', score: 85, reason: '3-candle bearish reversal closing >50% below first bullish bar after rally.' });
  }
  // Bullish Engulfing
  if (c1.dir === 'BEAR' && c0.dir === 'BULL' && last.o <= prev.c * 1.005 && last.c >= prev.o && c0.body > c1.body * 1.1) {
    hits.push({ name: 'Bullish Engulfing', bias: 'BUY', score: 82, reason: 'Bullish body completely engulfed prior bearish candle body.' });
  }
  // Bearish Engulfing
  if (c1.dir === 'BULL' && c0.dir === 'BEAR' && last.o >= prev.c * 0.995 && last.c <= prev.o && c0.body > c1.body * 1.1) {
    hits.push({ name: 'Bearish Engulfing', bias: 'SELL', score: 82, reason: 'Bearish body completely engulfed prior bullish candle body.' });
  }
  // Hammer / Dragonfly Doji
  if (lowerWick >= c0.body * 2.0 && upperWick <= c0.spread * 0.22 && recentDown) {
    const isDoji = c0.bodyRatio <= 0.12;
    hits.push({ name: isDoji ? 'Dragonfly Doji' : 'Hammer', bias: 'BUY', score: 78, reason: `Long lower rejection shadow (${r2((lowerWick / c0.spread) * 100)}% of range) after decline.` });
  }
  // Shooting Star / Gravestone Doji
  if (upperWick >= c0.body * 2.0 && lowerWick <= c0.spread * 0.22 && recentUp) {
    const isDoji = c0.bodyRatio <= 0.12;
    hits.push({ name: isDoji ? 'Gravestone Doji' : 'Shooting Star', bias: 'SELL', score: 78, reason: `Long upper rejection shadow (${r2((upperWick / c0.spread) * 100)}% of range) after rally.` });
  }
  // Bullish / Bearish Marubozu (ERC Momentum Candle)
  if (c0.bodyRatio >= 0.82 && c0.spread >= avgSpread * 1.15) {
    hits.push({
      name: c0.dir === 'BULL' ? 'Bullish Marubozu (ERC)' : 'Bearish Marubozu (ERC)',
      bias: c0.dir === 'BULL' ? 'BUY' : 'SELL',
      score: 80,
      reason: `${c0.dir === 'BULL' ? 'Buyers' : 'Sellers'} dominated open-to-close (${Math.round(c0.bodyRatio * 100)}% body).`
    });
  }
  // Blank Momentum Gap
  if (last.l > prev.h * 1.006) {
    hits.push({ name: 'Bullish Blank Gap', bias: 'BUY', score: 79, reason: `Blank momentum gap up above prior high Rs ${r2(prev.h)}.` });
  } else if (last.h < prev.l * 0.994) {
    hits.push({ name: 'Bearish Blank Gap', bias: 'SELL', score: 79, reason: `Blank momentum gap down below prior low Rs ${r2(prev.l)}.` });
  }

  if (!hits.length) return null;
  hits.sort((a, b) => b.score - a.score);
  const top = hits[0];
  const stopLoss = top.bias === 'BUY' ? r2(Math.min(last.l, prev.l) * 0.985) : r2(Math.max(last.h, prev.h) * 1.015);
  const risk = Math.max(1, Math.abs(last.c - stopLoss));
  const target = top.bias === 'BUY' ? r2(last.c + risk * 2.5) : r2(Math.max(1, last.c - risk * 2.5));
  return {
    id: 'candle',
    name: `Candlestick: ${top.name}`,
    pdfSource: 'Day 1 PDF (Candlesticks & Momentum/Base)',
    bias: top.bias,
    score: top.score,
    candleClass: `${c0.isERC ? 'ERC ' : c0.isNRC ? 'NRC ' : ''}${c0.isMomentum ? 'Momentum' : 'Base'}`,
    entryPrice: r2(last.c),
    stopLoss,
    target,
    riskReward: 2.5,
    reason: top.reason
  };
}

// ── STRATEGY 2: Institutional Order Block + FVG + Zone Freshness (Day 2 PDF, Pages 169–179) ──
function detectOrderBlock(bars) {
  if (bars.length < 40) return null;
  const sl = bars.slice(-120);
  const n = sl.length;
  const last = sl[n - 1];
  const avgSpread = sl.slice(-30).reduce((s, b) => s + Math.max(0.01, b.h - b.l), 0) / 30;

  let best = null;
  for (let i = 10; i < n - 6; i++) {
    const ob = sl[i];
    // Bullish OB: Bearish candle before strong impulsive up rally that breaks structure (BOS)
    if (ob.c < ob.o) {
      const priorSwingHi = Math.max(...sl.slice(Math.max(0, i - 12), i).map(b => b.h));
      const rallySlice = sl.slice(i + 1, Math.min(n - 2, i + 8));
      const rallyMax = Math.max(...rallySlice.map(b => b.h));
      const brokeStructure = rallyMax > priorSwingHi * 1.015;
      const strongImpulse = (rallyMax - ob.l) / ob.l >= 0.08;
      if (brokeStructure && strongImpulse) {
        const proximal = ob.o; // top of bearish candle body
        const distal = ob.l;
        const postSlice = sl.slice(i + 4);
        const minAfter = Math.min(...postSlice.map(b => b.l));
        if (minAfter < distal * 0.96) continue; // invalidated
        const touches = postSlice.filter(b => b.l <= proximal * 1.01 && b.h >= distal).length;
        const distPct = ((last.c - proximal) / proximal) * 100;
        if (distPct >= -2.5 && distPct <= 5.5 && touches <= 2) {
          const hasFVG = sl[i + 2] && sl[i + 2].l > ob.h;
          const stopLoss = r2(distal * 0.985);
          const target = r2(rallyMax * 0.98);
          const rr = r2((target - last.c) / Math.max(0.5, last.c - stopLoss));
          if (rr >= 1.7) {
            const score = Math.min(96, 72 + (touches <= 1 ? 10 : 0) + (hasFVG ? 8 : 0) + (rr >= 3 ? 6 : 0));
            if (!best || score > best.score) {
              best = {
                id: 'ob',
                name: `Bullish Order Block${hasFVG ? ' + FVG' : ''} (${touches <= 1 ? 'FTB' : '2TB'})`,
                pdfSource: 'Day 2 PDF (Order Blocks & Zone Freshness)',
                bias: 'BUY',
                score,
                zone: { proximal: r2(proximal), distal: r2(distal), date: ob.date },
                entryPrice: r2(last.c),
                stopLoss,
                target,
                riskReward: rr,
                reason: `Last bear candle (${ob.date}) before BOS rally to Rs ${r2(rallyMax)}; fresh ${touches <= 1 ? 'FTB' : '2TB'} retest at Rs ${r2(distal)}–${r2(proximal)}${hasFVG ? ' with FVG imbalance' : ''}.`
              };
            }
          }
        }
      }
    }
    // Bearish OB: Bullish candle before strong impulsive drop that breaks structure
    if (ob.c > ob.o && (ob.h - ob.l) <= avgSpread * 2.2) {
      const priorSwingLo = Math.min(...sl.slice(Math.max(0, i - 12), i).map(b => b.l));
      const dropSlice = sl.slice(i + 1, Math.min(n - 2, i + 8));
      const dropMin = Math.min(...dropSlice.map(b => b.l));
      const brokeStructure = dropMin < priorSwingLo * 0.985;
      const strongDrop = (ob.h - dropMin) / ob.h >= 0.08;
      if (brokeStructure && strongDrop) {
        const proximal = ob.o;
        const distal = ob.h;
        const postSlice = sl.slice(i + 4);
        const maxAfter = Math.max(...postSlice.map(b => b.h));
        if (maxAfter > distal * 1.04) continue;
        const distPct = ((proximal - last.c) / proximal) * 100;
        if (distPct >= -2.5 && distPct <= 5.0) {
          const score = 78;
          if (!best || score > best.score) {
            best = {
              id: 'ob',
              name: 'Bearish Order Block (Supply)',
              pdfSource: 'Day 2 PDF (Order Blocks & Zone Freshness)',
              bias: 'SELL',
              score,
              zone: { proximal: r2(proximal), distal: r2(distal), date: ob.date },
              entryPrice: r2(last.c),
              stopLoss: r2(distal * 1.015),
              target: r2(dropMin),
              riskReward: r2((last.c - dropMin) / Math.max(0.5, distal * 1.015 - last.c)),
              reason: `Last bull candle (${ob.date}) before BOS breakdown to Rs ${r2(dropMin)}; retesting Bearish OB Rs ${r2(proximal)}–${r2(distal)}.`
            };
          }
        }
      }
    }
  }
  return best;
}

// ── STRATEGY 3: Relative Strength vs Market Benchmark (Day 2 PDF, Pages 187–198 & 255) ──
function detectRelativeStrength(bars, benchmarkPct20d = 0) {
  if (bars.length < 35) return null;
  const n = bars.length;
  const c0 = bars[n - 1].c;
  const c10 = bars[n - 11].c;
  const c20 = bars[n - 21].c;
  const ret10 = ((c0 - c10) / c10) * 100;
  const ret20 = ((c0 - c20) / c20) * 100;
  const rsDelta = r2(ret20 - benchmarkPct20d);
  const hi60 = Math.max(...bars.slice(-60).map(b => b.h));
  const nearHigh = c0 >= hi60 * 0.94;

  if (rsDelta >= 5 && ret10 > 0) {
    const score = Math.min(95, Math.round(70 + Math.min(18, rsDelta * 0.9) + (nearHigh ? 7 : 0)));
    return {
      id: 'rs',
      name: nearHigh ? 'RS Leader (New RS High)' : 'RS Advancing Outperformer',
      pdfSource: 'Day 2 PDF (Relative Strength Line)',
      bias: 'BUY',
      score,
      rsDelta20d: rsDelta,
      entryPrice: r2(c0),
      stopLoss: r2(Math.min(...bars.slice(-10).map(b => b.l)) * 0.985),
      target: r2(c0 * 1.15),
      riskReward: r2((c0 * 0.15) / Math.max(1, c0 - Math.min(...bars.slice(-10).map(b => b.l)) * 0.985)),
      reason: `Outperforming NEPSE benchmark by +${rsDelta}% over 20D (+${r2(ret10)}% in 10D)${nearHigh ? ' near 60D high (true market leader)' : ''}.`
    };
  }
  if (rsDelta <= -8 && ret10 < -2) {
    return {
      id: 'rs',
      name: 'RS Laggard (Weak Distribution)',
      pdfSource: 'Day 2 PDF (Relative Strength Line)',
      bias: 'SELL',
      score: Math.min(90, Math.round(68 + Math.min(18, Math.abs(rsDelta) * 0.8))),
      rsDelta20d: rsDelta,
      entryPrice: r2(c0),
      stopLoss: r2(Math.max(...bars.slice(-10).map(b => b.h)) * 1.015),
      target: r2(c0 * 0.90),
      riskReward: 2.0,
      reason: `Underperforming NEPSE benchmark by ${rsDelta}% over 20D — RS line sloping down (avoid / distribution).`
    };
  }
  return null;
}

// ── STRATEGY 4: Chart Patterns — VCP & Breakout-Retest (Day 2 PDF, Pages 199–235) ──
function detectChartPatternVcp(bars) {
  if (bars.length < 45) return null;
  const sl = bars.slice(-60);
  const n = sl.length;
  const last = sl[n - 1];

  // A) VCP (Volatility Contraction Pattern): 3 progressively tighter 15-bar ranges + shrinking volume near pivot
  const r1 = sl.slice(n - 45, n - 30);
  const r2s = sl.slice(n - 30, n - 15);
  const r3 = sl.slice(n - 15);
  const pctRange = (arr) => {
    const hi = Math.max(...arr.map(b => b.h));
    const lo = Math.min(...arr.map(b => b.l));
    return lo > 0 ? ((hi - lo) / lo) * 100 : 99;
  };
  const d1 = pctRange(r1), d2 = pctRange(r2s), d3 = pctRange(r3);
  const v1 = r1.reduce((s, b) => s + b.v, 0) / r1.length;
  const v3 = r3.reduce((s, b) => s + b.v, 0) / r3.length;
  const pivotHi = Math.max(...r3.map(b => b.h));
  const pivotLo = Math.min(...r3.map(b => b.l));

  if (d1 > d2 * 1.15 && d2 > d3 * 1.12 && d3 <= 10.5 && last.c >= pivotHi * 0.95) {
    const volDry = v1 > 0 && v3 < v1 * 0.88;
    const stopLoss = r2(pivotLo * 0.985);
    const risk = Math.max(1, last.c - stopLoss);
    const target = r2(last.c + risk * 3.0);
    return {
      id: 'pattern',
      name: `VCP Contraction (${r2(d1)}%→${r2(d2)}%→${r2(d3)}%)`,
      pdfSource: 'Day 2 PDF (Chart Patterns & VCP)',
      bias: 'BUY',
      score: Math.min(94, 78 + (volDry ? 10 : 0) + (last.c >= pivotHi * 0.985 ? 6 : 0)),
      entryPrice: r2(last.c),
      stopLoss,
      target,
      riskReward: 3.0,
      reason: `Volatility contracted across 3 stages (${r2(d1)}% → ${r2(d2)}% → ${r2(d3)}%)${volDry ? ' with volume dry-up' : ''}, coiling near pivot Rs ${r2(pivotHi)}.`
    };
  }

  // B) Breakout & Retest of 30D Resistance
  const base30 = sl.slice(n - 38, n - 8);
  const resLvl = Math.max(...base30.map(b => b.h));
  const post8 = sl.slice(n - 8);
  const brokeOut = post8.some(b => b.c > resLvl * 1.015);
  const retesting = last.l <= resLvl * 1.025 && last.c >= resLvl * 0.985;
  if (brokeOut && retesting) {
    const stopLoss = r2(resLvl * 0.965);
    const risk = Math.max(1, last.c - stopLoss);
    return {
      id: 'pattern',
      name: 'Breakout & Retest (Bullish)',
      pdfSource: 'Day 2 PDF (Breakout & Retest)',
      bias: 'BUY',
      score: 84,
      entryPrice: r2(last.c),
      stopLoss,
      target: r2(last.c + risk * 2.8),
      riskReward: 2.8,
      reason: `Broke above 30D resistance Rs ${r2(resLvl)} and holding successful retest as new support.`
    };
  }

  return null;
}

// ── STRATEGY 5: VSA Effort vs Result + Commitment Matrix (Module 3 PDF, Pages 3–39) ──
function detectVsaEffortResult(bars, meta = {}) {
  if (bars.length < 22) return null;
  const n = bars.length;
  const last = bars[n - 1];
  const prev = bars[n - 2];
  const prior = bars.slice(n - 21, n - 1);
  const avgVol = prior.reduce((s, b) => s + b.v, 0) / prior.length;
  const avgSpread = prior.reduce((s, b) => s + Math.max(0.01, b.h - b.l), 0) / prior.length;

  const spread = Math.max(0.01, last.h - last.l);
  const rvol = avgVol > 0 ? r2(last.v / avgVol) : 1;
  const rSpread = avgSpread > 0 ? r2(spread / avgSpread) : 1;
  const closePos = r2(((last.c - last.l) / spread) * 100);
  const upBar = last.c >= prev.c;
  const bullCommit = last.c > prev.h;
  const bearCommit = last.c < prev.l;
  const flow = Number(meta.brokerFlowPct || 0);

  let sig = null;
  if (upBar && rvol >= 1.25 && rSpread >= 1.1 && closePos >= 70) {
    sig = {
      name: 'VSA: E(u):> R(u):> Bullish Synchronicity',
      bias: 'BUY',
      score: Math.min(96, Math.round(74 + rvol * 6 + (bullCommit ? 8 : 0) + (flow > 0 ? 5 : 0))),
      reason: `Effort (${rvol}x vol) & Result (${rSpread}x spread, close ${closePos}% of range) in sync${bullCommit ? ' with Bullish Commitment above prev high' : ''} (D > S).`
    };
  } else if (!upBar && rvol >= 1.35 && rSpread <= 0.95 && closePos >= 50) {
    sig = {
      name: 'VSA: E(d):> R(d):< Stopping / Absorption',
      bias: 'BUY',
      score: Math.min(94, Math.round(73 + rvol * 6 + (flow >= 0 ? 8 : 0))),
      reason: `High effort down (${rvol}x vol) produced narrow result (${rSpread}x spread, closed ${closePos}% up) — smart money absorbing supply!`
    };
  } else if (upBar && rvol <= 0.72 && rSpread >= 1.15 && closePos >= 72) {
    sig = {
      name: 'VSA: E(u):< R(u):> Ease of Movement (EOM)',
      bias: 'BUY',
      score: 72,
      reason: `Ease of Movement up (${rvol}x low vol, ${rSpread}x wide spread) — bullish but watch for operator offload risk.`
    };
  } else if (!upBar && rvol >= 1.25 && rSpread >= 1.1 && closePos <= 30) {
    sig = {
      name: 'VSA: E(d):> R(d):> Bearish Synchronicity',
      bias: 'SELL',
      score: Math.min(95, Math.round(74 + rvol * 6 + (bearCommit ? 8 : 0))),
      reason: `Heavy selling effort (${rvol}x vol) & wide down result (${rSpread}x spread, close ${closePos}%)${bearCommit ? ' with Bearish Commitment below prev low' : ''} (S > D).`
    };
  } else if (upBar && rvol <= 0.68 && rSpread <= 0.8 && !bullCommit) {
    sig = {
      name: 'VSA: E(u):<< R(u):< No Demand (Vulnerable)',
      bias: 'SELL',
      score: 74,
      reason: `Weak buying effort (${rvol}x vol) & narrow result (${rSpread}x spread) failing to close above prev high Rs ${r2(prev.h)}.`
    };
  }

  if (!sig) return null;
  const stopLoss = sig.bias === 'BUY' ? r2(last.l * 0.98) : r2(last.h * 1.02);
  const risk = Math.max(1, Math.abs(last.c - stopLoss));
  return {
    id: 'vsa_er',
    name: sig.name,
    pdfSource: 'Module 3 PDF (VSA Effort vs Result)',
    bias: sig.bias,
    score: sig.score,
    rvol,
    rSpread,
    closePosPct: closePos,
    entryPrice: r2(last.c),
    stopLoss,
    target: sig.bias === 'BUY' ? r2(last.c + risk * 2.5) : r2(Math.max(1, last.c - risk * 2.5)),
    riskReward: 2.5,
    reason: sig.reason
  };
}

// ── STRATEGY 6: Flag Limit Zone (FLZ — RBR / DBD) + 8 Odd Enhancers (Module 4 PDF, Pages 1–70) ──
function detectFlagLimitZone(bars) {
  if (bars.length < 45) return null;
  const sl = bars.slice(-140);
  const n = sl.length;
  const last = sl[n - 1];
  const avgSpread = sl.slice(-40).reduce((s, b) => s + Math.max(0.01, b.h - b.l), 0) / 40;

  let best = null;
  for (let i = 15; i < n - 8; i++) {
    const baseC = classifyCandle(sl[i], avgSpread);
    if (!baseC.isBase && !baseC.isNRC) continue;

    // RBR Demand FLZ: Momentum Rally -> Small NRC Base at SR -> Strong Imbalance Departure
    const prevMove = sl[i - 1].c > sl[i - 3].o * 1.03;
    const depEnd = Math.min(n - 4, i + 6);
    const depMax = Math.max(...sl.slice(i + 1, depEnd + 1).map(b => b.h));
    const depGain = ((depMax - sl[i].h) / sl[i].h) * 100;
    const zoneHeight = Math.max(0.5, sl[i].h - sl[i].l);
    const moveMultiple = (depMax - sl[i].h) / zoneHeight;

    if (prevMove && depGain >= 6 && moveMultiple >= 2.5) {
      const proximal = sl[i].h;
      const distal = sl[i].l;
      const post = sl.slice(depEnd + 1);
      if (!post.length) continue;
      if (Math.min(...post.map(b => b.l)) < distal * 0.96) continue;
      const touches = post.filter(b => b.l <= proximal * 1.01 && b.h >= distal).length;
      const distPct = ((last.c - proximal) / proximal) * 100;
      if (distPct >= -2.5 && distPct <= 5.5 && touches <= 2) {
        const hasGap = sl[i + 1] && sl[i + 1].l > sl[i].h;
        const stopLoss = r2(distal * 0.985);
        const target = r2(depMax * 0.98);
        const rr = r2((target - last.c) / Math.max(0.5, last.c - stopLoss));
        if (rr >= 1.8) {
          let score = 68 + (baseC.isNRC ? 8 : 0) + (moveMultiple >= 4 ? 8 : 4) + (touches <= 1 ? 8 : 0) + (hasGap ? 6 : 0);
          score = Math.min(97, score);
          if (!best || score > best.score) {
            best = {
              id: 'flz',
              name: `Demand FLZ (RBR ${touches <= 1 ? 'FTB' : '2TB'})`,
              pdfSource: 'Module 4 PDF (Flag Limit Zone + 8 Odd Enhancers)',
              bias: 'BUY',
              score,
              zone: { proximal: r2(proximal), distal: r2(distal), date: sl[i].date },
              entryPrice: r2(last.c),
              stopLoss,
              target,
              riskReward: rr,
              reason: `RBR Flag Limit Base (${sl[i].date}) with ${r2(moveMultiple)}x zone departure (+${r2(depGain)}%); fresh ${touches <= 1 ? 'FTB' : '2TB'} retest at Rs ${r2(distal)}–${r2(proximal)}.`
            };
          }
        }
      }
    }
  }
  return best;
}

// ── STRATEGY 7: FTR (Fail to Return — Double Engulfed + PAZ, Module 4 PDF, Pages 94–136) ──
function detectFtrZone(bars) {
  if (bars.length < 50) return null;
  const sl = bars.slice(-150);
  const n = sl.length;
  const last = sl[n - 1];

  // Demand FTR Rule (Page 101):
  // 1. SR Line H1 formed -> 2. H1 engulfed upside -> 3. H2 formed -> 4. Retrace base (FTRZ) -> 5. H2 engulfed upside
  let best = null;
  for (let i = 18; i < n - 12; i++) {
    const h1 = Math.max(...sl.slice(i - 16, i - 6).map(b => b.h));
    const h2Slice = sl.slice(i - 6, i);
    const h2 = Math.max(...h2Slice.map(b => b.h));
    if (h2 <= h1 * 1.015) continue; // Step 2: H1 engulfed upside forming H2

    // Step 4: Retrace base / V-shape at i..i+2 (must NOT return far below H1)
    const ftrLow = Math.min(sl[i].l, sl[i + 1].l);
    const ftrProx = Math.max(sl[i].o, sl[i].c, sl[i + 1].o, sl[i + 1].c);
    if (ftrLow < h1 * 0.96 || ftrLow >= h2 * 0.97) continue;

    // Step 5: H2 engulfed upside within next 2..10 bars
    const afterBase = sl.slice(i + 2, Math.min(n - 3, i + 12));
    const peak3 = Math.max(...afterBase.map(b => b.h));
    if (peak3 <= h2 * 1.02) continue;

    const rest = sl.slice(i + 4);
    if (Math.min(...rest.map(b => b.l)) < ftrLow * 0.95) continue; // broken
    const distPct = ((last.c - ftrProx) / ftrProx) * 100;
    if (distPct >= -2.5 && distPct <= 6.0) {
      const stopLoss = r2(ftrLow * 0.985);
      const target = r2(peak3 * 0.98);
      const rr = r2((target - last.c) / Math.max(0.5, last.c - stopLoss));
      if (rr >= 1.8) {
        const score = Math.min(96, 76 + (rr >= 3 ? 10 : 5) + (ftrLow >= h1 * 0.995 ? 7 : 0));
        if (!best || score > best.score) {
          best = {
            id: 'ftr',
            name: 'Demand FTRZ (Double Engulfed)',
            pdfSource: 'Module 4 PDF (FTR Fail to Return + PAZ)',
            bias: 'BUY',
            score,
            zone: { proximal: r2(ftrProx), distal: r2(ftrLow), h1: r2(h1), h2: r2(h2), date: sl[i].date },
            entryPrice: r2(last.c),
            stopLoss,
            target,
            riskReward: rr,
            reason: `Double Engulfed FTR: Engulfed H1 Rs ${r2(h1)} → H2 Rs ${r2(h2)} → peaked Rs ${r2(peak3)}; FTB at Demand FTRZ Rs ${r2(ftrLow)}–${r2(ftrProx)}.`
          };
        }
      }
    }
  }
  return best;
}

// ── STRATEGY 8: CAPS Rule (Authentic Zone Engulfed -> Retrace to Origin/Source CAP Zone, Module 4 PDF, Pages 137–147) ──
function detectCapsRule(bars) {
  if (bars.length < 50) return null;
  const sl = bars.slice(-150);
  const n = sl.length;
  const last = sl[n - 1];

  let best = null;
  // Bullish CAPS (DBR breaks Authentic Supply -> retrace to DBR CAP Zone)
  for (let i = 15; i < n - 10; i++) {
    const authSup = Math.max(...sl.slice(i - 15, i - 3).map(b => b.h));
    const capBase = sl.slice(i - 1, i + 2);
    const capLo = Math.min(...capBase.map(b => b.l));
    const capHi = Math.max(...capBase.map(b => Math.max(b.o, b.c)));
    // Must be a Drop-Base-Rally (price dropped into i, then rallied breaking authSup)
    const droppedIn = sl[i - 4] && sl[i - 4].h > capLo * 1.05;
    const after = sl.slice(i + 2, Math.min(n - 3, i + 15));
    const peak = Math.max(...after.map(b => b.h));
    if (droppedIn && peak > authSup * 1.02) {
      const rest = sl.slice(i + 5);
      if (Math.min(...rest.map(b => b.l)) < capLo * 0.95) continue;
      const distPct = ((last.c - capHi) / capHi) * 100;
      if (distPct >= -2.5 && distPct <= 5.5) {
        const stopLoss = r2(capLo * 0.985);
        const target = r2(peak * 0.98);
        const rr = r2((target - last.c) / Math.max(0.5, last.c - stopLoss));
        if (rr >= 1.8) {
          const score = Math.min(95, 76 + (rr >= 3 ? 10 : 4));
          if (!best || score > best.score) {
            best = {
              id: 'caps',
              name: 'Bullish CAPS Zone (DBR Engulfed Supply)',
              pdfSource: 'Module 4 PDF (CAPS Rule)',
              bias: 'BUY',
              score,
              zone: { proximal: r2(capHi), distal: r2(capLo), brokenZone: r2(authSup), date: sl[i].date },
              entryPrice: r2(last.c),
              stopLoss,
              target,
              riskReward: rr,
              reason: `DBR CAP Zone (${sl[i].date}) broke Authentic Supply Rs ${r2(authSup)} to Rs ${r2(peak)}; retraced into CAP Demand Rs ${r2(capLo)}–${r2(capHi)}.`
            };
          }
        }
      }
    }
  }
  return best;
}

// ── MASTER EVALUATOR: Runs ALL 9 Naasa PDF Strategies on a Single Stock ──────
function analyzeAllPdfStrategiesOnSymbol(sym, rawCandles, meta = {}, benchmarkPct20d = 0) {
  const symbol = String(sym || '').toUpperCase();
  const bars = normalizeCandles(rawCandles);
  if (bars.length < 35) return null;

  const last = bars[bars.length - 1];
  const strategies = [];

  // 1. CAN CAN (Module 4, Pages 148–160)
  const cc = canCanDetector.detectCanCanOnSymbol(symbol, rawCandles, meta);
  if (cc) {
    strategies.push({
      id: 'cancan',
      name: cc.type === 'BULLISH_CANCAN' ? 'Bullish CAN CAN (Demand + CP)' : 'Bearish CAN CAN (Supply + CP)',
      pdfSource: 'Module 4 PDF (CAN CAN Method)',
      bias: cc.bias,
      score: cc.score,
      zone: cc.demandZone || cc.supplyZone,
      entryPrice: cc.tradePlan?.entryPrice || cc.ltp,
      stopLoss: cc.tradePlan?.stopLoss || null,
      target: cc.tradePlan?.targetSupply || null,
      riskReward: cc.tradePlan?.riskReward || null,
      reason: cc.summary
    });
  }

  // 2–8. Remaining 7 engines (covering all 9 PDF frameworks)
  const runners = [
    () => detectFlagLimitZone(bars),
    () => detectFtrZone(bars),
    () => detectCapsRule(bars),
    () => detectOrderBlock(bars),
    () => detectVsaEffortResult(bars, meta),
    () => detectChartPatternVcp(bars),
    () => detectRelativeStrength(bars, benchmarkPct20d),
    () => detectDay1Candlesticks(bars),
    () => bookStrategies.detectWeinsteinStage(bars),
    () => bookStrategies.detectONeilBase(bars),
    () => bookStrategies.detectWyckoffRange(bars),
    () => bookStrategies.detectWyckoffNineTests(bars, benchmarkPct20d)
  ];
  for (const fn of runners) {
    try {
      const hit = fn();
      if (hit) strategies.push(hit);
    } catch (e) {}
  }

  if (!strategies.length) return null;

  const buys = strategies.filter(s => s.bias === 'BUY');
  const sells = strategies.filter(s => s.bias === 'SELL');
  const primaryBias = buys.length >= sells.length ? 'BUY' : 'SELL';
  const aligned = primaryBias === 'BUY' ? buys : sells;
  aligned.sort((a, b) => b.score - a.score);
  const topStrat = aligned[0];

  // Confluence bonus: +7 points per additional aligned PDF strategy!
  const confluenceBonus = Math.min(20, (aligned.length - 1) * 7);
  const flowBoost = (primaryBias === 'BUY' && Number(meta.brokerFlowPct || 0) >= 2) ? 4
    : (primaryBias === 'SELL' && Number(meta.brokerFlowPct || 0) <= -2) ? 4 : 0;
  const masterScore = Math.min(99, Math.round(topStrat.score + confluenceBonus + flowBoost));

  return {
    sym: symbol,
    name: meta.name || symbol,
    date: last.date,
    ltp: r2(meta.ltp || last.c),
    pct: r2(meta.pct || 0),
    turnoverCr: r2(meta.turnoverCr || 0),
    brokerFlowPct: r2(meta.brokerFlowPct || 0),
    bias: primaryBias,
    masterScore,
    confluenceCount: aligned.length,
    totalTriggered: strategies.length,
    primaryStrategy: topStrat.name,
    tradePlan: {
      entryPrice: topStrat.entryPrice || r2(meta.ltp || last.c),
      stopLoss: topStrat.stopLoss,
      target: topStrat.target,
      riskReward: topStrat.riskReward
    },
    riskPlan: bookStrategies.positionRisk(topStrat.entryPrice || r2(meta.ltp || last.c), topStrat.stopLoss),
    strategies
  };
}

const STRATEGY_CATALOG = [
  { id: 'cancan',  title: 'THE CAN CAN Method (Supply/Demand + Compression)', pdf: 'Module 4 (p.148-160)' },
  { id: 'flz',     title: 'Flag Limit Zone (FLZ — RBR/DBD + 8 Enhancers)',  pdf: 'Module 4 (p.1-70)' },
  { id: 'ftr',     title: 'Fail to Return (FTR Double Engulfed + PAZ)',      pdf: 'Module 4 (p.94-136)' },
  { id: 'caps',    title: 'CAPS Rule (DBR/RBD Origin of Engulf)',            pdf: 'Module 4 (p.137-147)' },
  { id: 'ob',      title: 'Institutional Order Block + FVG + Freshness',     pdf: 'Day 2 (p.169-179)' },
  { id: 'vsa_er',  title: 'VSA Effort vs Result + Commitment Matrix',        pdf: 'Module 3 VSA (p.3-39)' },
  { id: 'pattern', title: 'Chart Patterns (VCP & Breakout-Retest)',          pdf: 'Day 2 (p.199-235)' },
  { id: 'rs',      title: 'Relative Strength (RS vs NEPSE Benchmark)',       pdf: 'Day 2 (p.187-198)' },
  { id: 'candle',  title: 'Candlestick Reversals + Momentum/Base/ERC/NRC',   pdf: 'Day 1 (p.101-153)' },
  { id: 'stage',   title: 'Weinstein Stage Analysis (30-week MA Stage 2 / Stage 4)', pdf: 'Weinstein Stage Analysis' },
  { id: 'oneil',   title: "O'Neil Cup-with-Handle & Flat Base Breakouts",    pdf: 'How to Make Money in Stocks' },
  { id: 'wspring', title: 'Wyckoff Spring / SOS-LPS / Upthrust',             pdf: 'Wyckoff Stock Market Technique' },
  { id: 'wtests',  title: 'Wyckoff / Pruden 9 Buying Tests + 3:1 + 1% Risk', pdf: 'Pruden Three Skills of Top Trading' }
];

module.exports = {
  STRATEGY_CATALOG,
  analyzeAllPdfStrategiesOnSymbol
};
