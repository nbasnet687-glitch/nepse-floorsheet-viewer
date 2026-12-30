'use strict';

/**
 * Backtest Winning Strategy AI Agent (NEPSE Edition)
 * --------------------------------------------------
 * Trades in historical back-dates (2024–2026 daily OHLCV) across the most liquid
 * NEPSE stocks using real 0.85% round-trip NEPSE fees, tests 4 proven Wall Street
 * strategies on every stock, validates out-of-sample (70/30 split), and picks the
 * highest-edge winning stock + exact Entry, Stop-Loss, Target & Kelly Position Size.
 */

const NEPSE_FEE = 0.0085; // ~0.85% round-trip broker + SEBON + DP fees

function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function normalizeCandles(raw) {
  return (Array.isArray(raw) ? raw : []).map(x => ({
    date: String(x.time || x.date || ''),
    o: Number(x.open ?? x.o ?? 0),
    h: Number(x.high ?? x.h ?? 0),
    l: Number(x.low ?? x.l ?? 0),
    c: Number(x.close ?? x.c ?? 0),
    v: Number(x.volume ?? x.v ?? 0)
  })).filter(x => x.c > 0);
}

function calcEMA(vals, period) {
  const k = 2 / (period + 1);
  const out = new Array(vals.length).fill(vals[0] || 0);
  let prev = vals[0] || 0;
  for (let i = 1; i < vals.length; i++) {
    prev = vals[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function calcSMA(vals, period) {
  const out = new Array(vals.length).fill(vals[0] || 0);
  let sum = 0;
  for (let i = 0; i < vals.length; i++) {
    sum += vals[i];
    if (i >= period) sum -= vals[i - period];
    out[i] = sum / Math.min(i + 1, period);
  }
  return out;
}

function calcRSI(closes, period) {
  const out = new Array(closes.length).fill(50);
  if (closes.length <= period) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) g += d; else l -= d;
  }
  let avgG = g / period, avgL = l / period;
  out[period] = avgL === 0 ? 100 : 100 - (100 / (1 + avgG / avgL));
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgG = (avgG * (period - 1) + (d > 0 ? d : 0)) / period;
    avgL = (avgL * (period - 1) + (d < 0 ? -d : 0)) / period;
    out[i] = avgL === 0 ? 100 : 100 - (100 / (1 + avgG / avgL));
  }
  return out;
}

function computeIndicators(candles) {
  const closes = candles.map(x => x.c);
  const vols = candles.map(x => x.v);
  const n = candles.length;
  const sma5 = calcSMA(closes, 5);
  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const ema20 = calcEMA(closes, 20);
  const rsi2 = calcRSI(closes, 2);
  const rsi14 = calcRSI(closes, 14);

  const z20 = new Array(n).fill(0);
  const rvol20 = new Array(n).fill(1);
  const high15 = new Array(n).fill(0);
  const atr14 = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    const st20 = Math.max(0, i - 19);
    const cnt20 = i - st20 + 1;
    let vSum = 0, varSum = 0;
    for (let j = st20; j <= i; j++) {
      vSum += vols[j];
      varSum += Math.pow(closes[j] - sma20[i], 2);
    }
    const std = Math.sqrt(varSum / cnt20) || 1e-6;
    z20[i] = (closes[i] - sma20[i]) / std;
    const avgV = vSum / cnt20;
    rvol20[i] = avgV > 0 ? vols[i] / avgV : 1;

    let maxH = 0;
    for (let j = Math.max(0, i - 15); j < i; j++) maxH = Math.max(maxH, candles[j].h);
    high15[i] = maxH || candles[i].h;

    const tr = i === 0
      ? (candles[i].h - candles[i].l)
      : Math.max(candles[i].h - candles[i].l, Math.abs(candles[i].h - candles[i - 1].c), Math.abs(candles[i].l - candles[i - 1].c));
    atr14[i] = i === 0 ? tr : ((atr14[i - 1] * 13 + tr) / 14);
  }

  // Supertrend (10, 3) direction array
  const stDir = new Array(n).fill(1);
  const stVal = new Array(n).fill(closes[0]);
  const up = new Array(n).fill(0);
  const lo = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const hl2 = (candles[i].h + candles[i].l) / 2;
    const bUp = hl2 + 2.8 * atr14[i];
    const bLo = hl2 - 2.8 * atr14[i];
    if (i === 0) { up[i] = bUp; lo[i] = bLo; stDir[i] = 1; }
    else {
      up[i] = (bUp < up[i - 1] || closes[i - 1] > up[i - 1]) ? bUp : up[i - 1];
      lo[i] = (bLo > lo[i - 1] || closes[i - 1] < lo[i - 1]) ? bLo : lo[i - 1];
      if (stDir[i - 1] === -1 && closes[i] > up[i - 1]) stDir[i] = 1;
      else if (stDir[i - 1] === 1 && closes[i] < lo[i - 1]) stDir[i] = -1;
      else stDir[i] = stDir[i - 1];
    }
    stVal[i] = stDir[i] === 1 ? lo[i] : up[i];
  }

  return { closes, sma5, sma20, sma50, ema20, rsi2, rsi14, z20, rvol20, high15, atr14, stDir, stVal };
}

const STRATEGIES = [
  {
    id: 'connors_rsi2',
    name: 'Wall St Connors RSI(2) Pullback',
    slPct: 5.5,
    tpPct: 10.0,
    entryCheck: (i, c, f) => f.closes[i] > f.sma50[i] * 0.98 && f.rsi2[i] <= 18,
    exitCheck:  (i, c, f, entryPx) => f.closes[i] >= f.sma5[i] && f.closes[i] > entryPx * 1.01
  },
  {
    id: 'simons_zscore',
    name: 'Jim Simons Z-Score Mean Reversion',
    slPct: 6.0,
    tpPct: 11.0,
    entryCheck: (i, c, f) => f.z20[i] <= -1.45 && f.rsi14[i] <= 42,
    exitCheck:  (i, c, f, entryPx) => f.closes[i] >= f.sma20[i] && f.closes[i] > entryPx * 1.012
  },
  {
    id: 'canslim_breakout',
    name: 'CAN SLIM High-Volume Breakout',
    slPct: 6.5,
    tpPct: 16.0,
    entryCheck: (i, c, f) => f.closes[i] >= f.high15[i] * 0.995 && f.rvol20[i] >= 1.35 && f.closes[i] > f.sma20[i],
    exitCheck:  (i, c, f, entryPx) => f.closes[i] < f.ema20[i] * 0.985 && f.closes[i] > entryPx * 1.02
  },
  {
    id: 'supertrend_rider',
    name: 'Naasa X Supertrend(10,3) Rider',
    slPct: 6.0,
    tpPct: 15.0,
    entryCheck: (i, c, f) => f.stDir[i] === 1 && (i > 0 && (f.stDir[i - 1] === -1 || (f.closes[i] > f.ema20[i] && f.rsi14[i] >= 48 && f.rsi14[i] <= 66))),
    exitCheck:  (i, c, f) => f.stDir[i] === -1
  }
];

function backtestStrategy(candles, feat, strat, startIdx, endIdx) {
  let equity = 100000;
  let peak = equity;
  let maxDd = 0;
  let inPos = false;
  let entryPx = 0;
  let highest = 0;
  const rets = [];

  for (let i = Math.max(20, startIdx); i < Math.min(candles.length, endIdx); i++) {
    const bar = candles[i];
    if (inPos) {
      highest = Math.max(highest, bar.h);
      const slPx = entryPx * (1 - strat.slPct / 100);
      const tpPx = entryPx * (1 + strat.tpPct / 100);
      const trailPx = highest * 0.955;
      let exitPx = null;
      if (bar.l <= slPx) exitPx = slPx;
      else if (bar.h >= tpPx) exitPx = tpPx;
      else if (highest >= entryPx * 1.06 && bar.c <= trailPx) exitPx = bar.c;
      else if (strat.exitCheck(i, candles, feat, entryPx)) exitPx = bar.c;

      if (exitPx !== null) {
        const netRet = ((exitPx - entryPx) / entryPx) - NEPSE_FEE;
        equity *= (1 + netRet);
        rets.push(netRet);
        inPos = false;
      }
    } else if (strat.entryCheck(i, candles, feat)) {
      inPos = true;
      entryPx = bar.c;
      highest = bar.c;
    }
    const mark = inPos ? equity * (bar.c / entryPx) : equity;
    if (mark > peak) peak = mark;
    const dd = peak > 0 ? ((peak - mark) / peak) * 100 : 0;
    if (dd > maxDd) maxDd = dd;
  }

  if (inPos && endIdx > startIdx) {
    const lastPx = candles[Math.min(candles.length - 1, endIdx - 1)].c;
    const netRet = ((lastPx - entryPx) / entryPx) - NEPSE_FEE;
    equity *= (1 + netRet);
    rets.push(netRet);
  }

  const trades = rets.length;
  const wins = rets.filter(x => x > 0).length;
  const winRatePct = trades ? r2((wins / trades) * 100) : 0;
  const netReturnPct = r2(((equity - 100000) / 100000) * 100);
  const gp = rets.filter(x => x > 0).reduce((s, x) => s + x, 0);
  const gl = Math.abs(rets.filter(x => x < 0).reduce((s, x) => s + x, 0));
  const profitFactor = gl > 0 ? r2(gp / gl) : (gp > 0 ? 3.5 : 0);
  const avg = trades ? rets.reduce((s, x) => s + x, 0) / trades : 0;
  const std = trades > 1 ? Math.sqrt(rets.reduce((s, x) => s + Math.pow(x - avg, 2), 0) / (trades - 1)) : 0.05;
  const sharpe = std > 0 ? r2((avg / std) * Math.sqrt(Math.max(1, trades))) : 0;

  return { trades, wins, winRatePct, netReturnPct, profitFactor, sharpe, maxDrawdownPct: r2(maxDd) };
}

function evaluateSymbolAllStrategies(sym, rawCandles, meta = {}) {
  const candles = normalizeCandles(rawCandles);
  if (candles.length < 30) return null;
  const feat = computeIndicators(candles);
  const startBar = Math.min(20, Math.floor(candles.length * 0.15));
  const splitIdx = Math.floor(candles.length * 0.70);
  const lastIdx = candles.length - 1;
  const lastBar = candles[lastIdx];

  // Also locate exact index of earliest synced floorsheet date in the system if provided
  const fsStartDate = String(meta.systemSyncedFrom || '');
  const fsStartIdx = fsStartDate ? Math.max(startBar, candles.findIndex(c => c.date >= fsStartDate)) : splitIdx;

  let best = null;
  for (const strat of STRATEGIES) {
    const full = backtestStrategy(candles, feat, strat, startBar, candles.length);
    const oos  = backtestStrategy(candles, feat, strat, splitIdx, candles.length);
    const fsWin = backtestStrategy(candles, feat, strat, fsStartIdx, candles.length);
    if (full.trades < 3) continue;

    // Check if the winning strategy is triggering NOW (last 2 bars) or near entry!
    const triggerNow = strat.entryCheck(lastIdx, candles, feat) || strat.entryCheck(lastIdx - 1, candles, feat);
    const edgeScore = r2(
      full.winRatePct * 0.45 +
      clamp(full.netReturnPct, -30, 120) * 0.35 +
      clamp(oos.netReturnPct, -20, 60) * 0.45 +
      clamp(full.profitFactor, 0, 4) * 8 +
      clamp(full.sharpe, -1, 4) * 6 -
      full.maxDrawdownPct * 0.35 +
      (triggerNow ? 18 : 0) +
      ((Number(meta.brokerFlowPct || 0) > 2) ? 6 : 0)
    );

    if (!best || edgeScore > best.edgeScore) {
      const ltp = r2(meta.ltp || lastBar.c);
      const sl = r2(ltp * (1 - strat.slPct / 100));
      const tp1 = r2(ltp * (1 + strat.tpPct / 100));
      const tp2 = r2(ltp * (1 + (strat.tpPct * 1.5) / 100));
      const feeBe = r2(ltp * (1 + NEPSE_FEE));
      const rr = r2((tp1 - ltp) / Math.max(0.5, ltp - sl));
      const pWin = clamp(full.winRatePct / 100, 0.25, 0.85);
      const kellyPct = r2(clamp((pWin - (1 - pWin) / Math.max(0.8, rr)) * 0.25 * 100, 3, 15));

      best = {
        sym: String(sym).toUpperCase(),
        name: meta.name || sym,
        date: lastBar.date,
        dataFetchedFrom: candles[0].date,
        totalBarsFetched: candles.length,
        backtestRange: `${candles[startBar].date} → ${lastBar.date}`,
        floorsheetWindowRange: `${candles[Math.min(fsStartIdx, lastIdx)].date} → ${lastBar.date}`,
        ltp,
        pct: r2(meta.pct || 0),
        turnoverCr: r2(meta.turnoverCr || 0),
        brokerFlowPct: r2(meta.brokerFlowPct || 0),
        strategyId: strat.id,
        strategyName: strat.name,
        liveSignal: triggerNow ? '🟢 LIVE BUY TRIGGER NOW' : '🔵 PULLBACK / WATCH ENTRY',
        triggerNow,
        edgeScore,
        backtest: full,
        oosValidation: oos,
        floorsheetWindowBacktest: fsWin,
        tradePlan: {
          entryPrice: triggerNow ? ltp : r2(ltp * 0.992),
          stopLoss: sl,
          target1: tp1,
          target2: tp2,
          feeBreakEven: feeBe,
          riskReward: rr,
          positionSizePct: kellyPct
        }
      };
    }
  }
  return best;
}

module.exports = { evaluateSymbolAllStrategies, STRATEGIES };
