'use strict';

/**
 * Naasa X 3.0 AI Model — Quantitative NEPSE Intelligence Engine
 * -------------------------------------------------------------
 * Inspired by Naasa X 3.0 (Ask X AI, NepSphere Market Map, Multi-Indicator Radar,
 * and Smart-Money Broker Accumulation).
 * Zero external dependencies.
 * Computes:
 *   - Supertrend (10, 3)
 *   - MACD (12, 26, 9)
 *   - Bollinger Bands (20, 2)
 *   - EMA (20, 50) & RSI (14)
 *   - Broker Accumulation & Relative Volume Spike
 *   - 0-100 Naasa X AI Score + Plain-Language "Ask X AI" Verdict & Trade Plan
 */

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

function calcRSI(closes, period = 14) {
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

function calcSupertrend(candles, period = 10, mult = 3) {
  const n = candles.length;
  if (n < period + 2) return { trend: 'NEUTRAL', value: candles[n - 1]?.c || 0, flipped: false };
  const atr = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const tr = i === 0
      ? (candles[i].h - candles[i].l)
      : Math.max(candles[i].h - candles[i].l, Math.abs(candles[i].h - candles[i - 1].c), Math.abs(candles[i].l - candles[i - 1].c));
    atr[i] = i === 0 ? tr : ((atr[i - 1] * (period - 1) + tr) / period);
  }
  const upper = new Array(n).fill(0);
  const lower = new Array(n).fill(0);
  const dir = new Array(n).fill(1); // 1 = BULLISH, -1 = BEARISH

  for (let i = 0; i < n; i++) {
    const hl2 = (candles[i].h + candles[i].l) / 2;
    const basicUp = hl2 + mult * atr[i];
    const basicLo = hl2 - mult * atr[i];
    if (i === 0) {
      upper[i] = basicUp; lower[i] = basicLo; dir[i] = 1;
    } else {
      upper[i] = (basicUp < upper[i - 1] || candles[i - 1].c > upper[i - 1]) ? basicUp : upper[i - 1];
      lower[i] = (basicLo > lower[i - 1] || candles[i - 1].c < lower[i - 1]) ? basicLo : lower[i - 1];
      if (dir[i - 1] === -1 && candles[i].c > upper[i - 1]) dir[i] = 1;
      else if (dir[i - 1] === 1 && candles[i].c < lower[i - 1]) dir[i] = -1;
      else dir[i] = dir[i - 1];
    }
  }
  const lastDir = dir[n - 1];
  const prevDir = dir[n - 2];
  return {
    trend: lastDir === 1 ? 'BULLISH' : 'BEARISH',
    value: r2(lastDir === 1 ? lower[n - 1] : upper[n - 1]),
    flipped: lastDir !== prevDir,
    atr: r2(atr[n - 1])
  };
}

function calcMACD(closes) {
  const ema12 = calcEMA(closes, 12);
  const ema26 = calcEMA(closes, 26);
  const macdLine = closes.map((_, i) => ema12[i] - ema26[i]);
  const signalLine = calcEMA(macdLine, 9);
  const i = closes.length - 1;
  const p = Math.max(0, i - 1);
  const hist = macdLine[i] - signalLine[i];
  const prevHist = macdLine[p] - signalLine[p];
  return {
    macd: r2(macdLine[i]),
    signal: r2(signalLine[i]),
    histogram: r2(hist),
    bullishCross: prevHist <= 0 && hist > 0,
    bearishCross: prevHist >= 0 && hist < 0,
    trend: hist >= 0 ? 'BULLISH' : 'BEARISH'
  };
}

function calcBollinger(closes, period = 20, mult = 2) {
  const sl = closes.slice(-period);
  const mean = sl.reduce((s, x) => s + x, 0) / Math.max(1, sl.length);
  const std = Math.sqrt(sl.reduce((s, x) => s + Math.pow(x - mean, 2), 0) / Math.max(1, sl.length));
  const upper = mean + mult * std;
  const lower = mean - mult * std;
  const last = closes[closes.length - 1] || mean;
  const widthPct = mean > 0 ? r2(((upper - lower) / mean) * 100) : 0;
  let state = 'MID-BAND';
  if (last >= upper * 0.995) state = 'UPPER BREAKOUT';
  else if (last <= lower * 1.005) state = 'OVERSOLD LOWER BAND';
  else if (widthPct <= 6.5) state = 'SQUEEZE (BREAKOUT WATCH)';
  return { middle: r2(mean), upper: r2(upper), lower: r2(lower), widthPct, state };
}

function runNaasaXAnalysis(sym, rawCandles, ctx = {}) {
  const symbol = String(sym || 'NABIL').toUpperCase();
  const candles = normalizeCandles(rawCandles);
  if (candles.length < 22) {
    return { ok: false, error: `Need at least 22 candles for Naasa X AI analysis on ${symbol}` };
  }

  const closes = candles.map(x => x.c);
  const vols = candles.map(x => x.v);
  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2] || last;
  const ltp = r2(ctx.ltp || last.c);
  const pct = ctx.pct != null ? r2(ctx.pct) : (prev.c > 0 ? r2(((ltp - prev.c) / prev.c) * 100) : 0);

  const ema20Arr = calcEMA(closes, 20);
  const ema50Arr = calcEMA(closes, 50);
  const rsiArr = calcRSI(closes, 14);
  const ema20 = r2(ema20Arr[ema20Arr.length - 1]);
  const ema50 = r2(ema50Arr[ema50Arr.length - 1]);
  const rsi14 = r2(rsiArr[rsiArr.length - 1]);
  const supertrend = calcSupertrend(candles, 10, 3);
  const macd = calcMACD(closes);
  const bb = calcBollinger(closes, 20, 2);

  const avgVol20 = vols.slice(-21, -1).reduce((s, x) => s + x, 0) / Math.max(1, vols.slice(-21, -1).length);
  const rvol = avgVol20 > 0 ? r2(last.v / avgVol20) : 1;
  const brokerFlowPct = Number(ctx.brokerFlowPct || 0);
  const pe = Number(ctx.pe || 0);
  const pbv = Number(ctx.pbv || 0);

  // Sub-scores (0..100)
  let techScore = 50;
  if (supertrend.trend === 'BULLISH') techScore += 18; else techScore -= 14;
  if (macd.trend === 'BULLISH') techScore += 12; else techScore -= 10;
  if (macd.bullishCross) techScore += 8;
  if (ltp > ema20) techScore += 8; else techScore -= 6;
  if (ema20 > ema50) techScore += 6; else techScore -= 5;
  if (rsi14 >= 35 && rsi14 <= 66) techScore += 6;
  else if (rsi14 < 30) techScore += 8; // oversold bounce zone
  else if (rsi14 > 74) techScore -= 10; // overbought risk
  techScore = clamp(Math.round(techScore), 10, 99);

  let flowScore = 50;
  flowScore += clamp(brokerFlowPct * 1.4, -25, 30);
  if (rvol >= 1.5 && pct > 0) flowScore += 15;
  else if (rvol >= 1.5 && pct < 0) flowScore -= 12;
  flowScore = clamp(Math.round(flowScore), 10, 99);

  let fundScore = 58;
  if (pe > 0 && pe < 22) fundScore += 16;
  else if (pe >= 22 && pe <= 35) fundScore += 6;
  else if (pe > 55) fundScore -= 14;
  if (pbv > 0 && pbv < 2.8) fundScore += 10;
  else if (pbv > 5.5) fundScore -= 8;
  fundScore = clamp(Math.round(fundScore), 15, 96);

  const naasaXScore = Math.round(techScore * 0.45 + flowScore * 0.35 + fundScore * 0.20);

  let verdict = 'HOLD / WATCH';
  let verdictBadge = '🟡';
  if (naasaXScore >= 72) { verdict = 'STRONG BUY (NAASA X ALPHA)'; verdictBadge = '🟢'; }
  else if (naasaXScore >= 60) { verdict = 'BUY / ACCUMULATE'; verdictBadge = '🔵'; }
  else if (naasaXScore <= 38) { verdict = 'SELL / AVOID'; verdictBadge = '🔴'; }
  else if (naasaXScore <= 47) { verdict = 'WEAK / REDUCE'; verdictBadge = '🟠'; }

  // Trade Levels grounded in Supertrend + ATR + Bollinger
  const atr = Math.max(ltp * 0.02, supertrend.atr || (ltp * 0.025));
  const stopLoss = r2(
    supertrend.trend === 'BULLISH' && supertrend.value < ltp && supertrend.value > ltp * 0.88
      ? supertrend.value
      : (ltp - atr * 1.8)
  );
  const risk = Math.max(1, ltp - stopLoss);
  const target1 = r2(Math.max(bb.upper, ltp + risk * 1.8));
  const target2 = r2(ltp + risk * 3.0);
  const rr = r2((target1 - ltp) / risk);

  // Plain-Language "Ask X AI" Executive Brief
  const reasons = [];
  reasons.push(`Supertrend(10,3) is ${supertrend.trend} at Rs ${supertrend.value}${supertrend.flipped ? ' (FRESH FLIP!)' : ''}`);
  reasons.push(`MACD is ${macd.trend} (${macd.histogram >= 0 ? '+' : ''}${macd.histogram}${macd.bullishCross ? ', Bullish Cross' : ''}) with RSI(14) at ${rsi14}`);
  reasons.push(`Bollinger Bands show ${bb.state} (Width ${bb.widthPct}%) and Relative Volume is ${rvol}x`);
  if (brokerFlowPct !== 0) {
    reasons.push(`Top-3 Institutional Broker Flow is ${brokerFlowPct >= 0 ? '+' : ''}${brokerFlowPct}% (${brokerFlowPct >= 5 ? 'active accumulation' : (brokerFlowPct <= -5 ? 'distribution pressure' : 'balanced')})`);
  }

  const askXSummary = `${symbol} scores ${naasaXScore}/100 (${verdict}) on the Naasa X AI Radar. ${reasons.join('. ')}. Suggested risk-managed plan: Entry near Rs ${ltp}, Hard Stop at Rs ${stopLoss}, Target 1 at Rs ${target1} (${rr}R) and Target 2 at Rs ${target2}.`;

  return {
    ok: true,
    model: 'Naasa X 3.0 AI Radar',
    sym: symbol,
    companyName: ctx.companyName || symbol,
    date: last.date,
    ltp,
    pct,
    naasaXScore,
    verdict,
    verdictBadge,
    subScores: { technical: techScore, brokerFlow: flowScore, fundamental: fundScore },
    radar: {
      supertrend,
      macd,
      bollinger: bb,
      ema20,
      ema50,
      rsi14,
      rvol,
      brokerFlowPct
    },
    tradePlan: {
      entry: ltp,
      stopLoss,
      target1,
      target2,
      riskReward: rr
    },
    askXSummary
  };
}

function buildNepSphereData(stocks, sessionDate = '', source = '') {
  const list = (Array.isArray(stocks) ? stocks : []).filter(s => s.sym && Number(s.ltp || 0) > 0);
  const sorted = [...list].sort((a, b) => Number(b.amt ?? b.turnover ?? 0) - Number(a.amt ?? a.turnover ?? 0));
  const maxTurn = Math.max(1, ...sorted.slice(0, 32).map(s => Number(s.amt ?? s.turnover ?? 0)));

  const bubbles = sorted.slice(0, 32).map(s => {
    const turn = Number(s.amt ?? s.turnover ?? 0);
    const pct = r2(s.pct || 0);
    const size = Math.round(44 + Math.sqrt(turn / maxTurn) * 58); // 44px..102px bubble diameter
    return {
      sym: String(s.sym).toUpperCase(),
      name: s.name || s.sym,
      ltp: r2(s.ltp),
      pct,
      turnoverCr: r2(turn / 1e7),
      qty: Number(s.qty ?? s.volume ?? 0),
      size
    };
  });

  const posCircuits = list.filter(s => Number(s.pct || 0) >= 9.0).map(s => ({ sym: s.sym, ltp: r2(s.ltp), pct: r2(s.pct) }));
  const negCircuits = list.filter(s => Number(s.pct || 0) <= -9.0).map(s => ({ sym: s.sym, ltp: r2(s.ltp), pct: r2(s.pct) }));

  return {
    ok: true,
    model: 'Naasa X NepSphere',
    sessionDate,
    source,
    totalStocks: list.length,
    positiveCircuits: posCircuits,
    negativeCircuits: negCircuits,
    bubbles
  };
}

module.exports = {
  runNaasaXAnalysis,
  buildNepSphereData
};
