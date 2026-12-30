'use strict';

/**
 * Classic Trading-Book Strategy Engine
 * ------------------------------------
 *  - Stan Weinstein  "Secrets for Profiting in Bull & Bear Markets"  -> Stage Analysis (30-week MA ~ 150 daily bars)
 *  - William O'Neil  "How to Make Money in Stocks" (CAN SLIM trilogy) -> Cup-with-Handle / Flat Base pivot breakouts, 7-8% stop
 *  - Richard Wyckoff "Stock Market Technique" + Hank Pruden "Three Skills of Top Trading"
 *        -> Spring / Upthrust / SOS-LPS range logic, the "9 Buying Tests", 3:1 reward-risk rule,
 *           stop-order discipline and 1%-risk position sizing (Pruden's risk-management skill)
 */

function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

function smaAt(bars, len, endIdx) {
  if (endIdx + 1 < len) return null;
  let s = 0;
  for (let i = endIdx - len + 1; i <= endIdx; i++) s += bars[i].c;
  return s / len;
}

function avgVol(bars, from, to) {
  const a = Math.max(0, from), b = Math.min(bars.length - 1, to);
  if (b < a) return 0;
  let s = 0;
  for (let i = a; i <= b; i++) s += bars[i].v;
  return s / (b - a + 1);
}

// ── Pruden "Risk Management" skill: fixed-fractional position sizing ─────────
function positionRisk(entry, stop, capital = 500000, riskPct = 1) {
  const e = Number(entry), s = Number(stop);
  if (!(e > 0) || !(s > 0) || e === s) return null;
  const perShare = Math.abs(e - s);
  const maxLoss = capital * (riskPct / 100);
  const shares = Math.max(0, Math.floor(maxLoss / perShare));
  return {
    capital,
    riskPct,
    riskPerShare: r2(perShare),
    shares,
    positionValue: r2(shares * e),
    maxLossRs: r2(shares * perShare)
  };
}

// ── 1. WEINSTEIN STAGE ANALYSIS ──────────────────────────────────────────────
function detectWeinsteinStage(bars) {
  if (bars.length < 175) return null;
  const n = bars.length;
  const last = bars[n - 1];
  const ma = smaAt(bars, 150, n - 1);
  const maPrev = smaAt(bars, 150, n - 21);
  if (!ma || !maPrev) return null;
  const slopePct = ((ma - maPrev) / maPrev) * 100;
  const v20 = avgVol(bars, n - 21, n - 2);
  const rvolMax = Math.max(...bars.slice(-3).map(b => (v20 > 0 ? b.v / v20 : 1)));
  const base = bars.slice(n - 45, n - 3);
  const baseHi = Math.max(...base.map(b => b.h));
  const baseLo = Math.min(...base.map(b => b.l));
  const baseDepth = ((baseHi - baseLo) / baseLo) * 100;
  const above = last.c > ma;
  const recentLow = Math.min(...bars.slice(-15).map(b => b.l));

  // Stage 2 breakout: base (Stage 1) -> close through resistance on heavy volume, 30W MA flat/rising
  if (above && slopePct > -0.5 && last.c >= baseHi * 0.995 && last.c <= baseHi * 1.12 && baseDepth <= 40 && rvolMax >= 1.4) {
    let stop = Math.min(recentLow, ma) * 0.985;
    if (last.c - stop > last.c * 0.12) stop = last.c * 0.9;
    const risk = Math.max(0.5, last.c - stop);
    const target = Math.max(last.c + (baseHi - baseLo), last.c + risk * 2.2);
    return {
      id: 'stage',
      name: 'Weinstein Stage 2 Breakout',
      pdfSource: 'Weinstein Stage Analysis (Stage 1 base -> Stage 2 advance)',
      bias: 'BUY',
      score: Math.min(95, Math.round(74 + (rvolMax >= 2 ? 8 : 3) + (slopePct > 1 ? 6 : 0) + (baseDepth <= 25 ? 4 : 0))),
      entryPrice: r2(last.c),
      stopLoss: r2(stop),
      target: r2(target),
      riskReward: r2((target - last.c) / risk),
      reason: `Closed above ${n - 3 - (n - 45)}-bar base high Rs ${r2(baseHi)} on ${r2(rvolMax)}x volume; 30-week MA Rs ${r2(ma)} ${slopePct >= 0 ? 'rising' : 'flattening'} (${r2(slopePct)}% / 20D).`
    };
  }

  // Stage 2 advancing: low-risk pullback to a rising 30-week MA
  if (above && slopePct > 2 && last.c <= ma * 1.05 && last.c >= ma * 0.99) {
    const stop = ma * 0.96;
    const risk = Math.max(0.5, last.c - stop);
    const target = Math.max(Math.max(...bars.slice(-60).map(b => b.h)) * 1.03, last.c + risk * 2.2);
    return {
      id: 'stage',
      name: 'Weinstein Stage 2 Pullback to 30W MA',
      pdfSource: 'Weinstein Stage Analysis (buy the dip in an advancing stage)',
      bias: 'BUY',
      score: 78,
      entryPrice: r2(last.c),
      stopLoss: r2(stop),
      target: r2(target),
      riskReward: r2((target - last.c) / risk),
      reason: `Uptrend intact (30W MA +${r2(slopePct)}%/20D) and price back at the moving average Rs ${r2(ma)} — low-risk add point.`
    };
  }

  // Stage 4 decline: below a falling 30-week MA and breaking base support -> avoid / sell
  if (!above && slopePct < -1 && last.c <= baseLo * 1.005) {
    return {
      id: 'stage',
      name: 'Weinstein Stage 4 Decline',
      pdfSource: 'Weinstein Stage Analysis (never hold Stage 4)',
      bias: 'SELL',
      score: Math.min(93, Math.round(78 + Math.min(10, Math.abs(slopePct)))),
      entryPrice: r2(last.c),
      stopLoss: r2(last.c * 1.06),
      target: r2(last.c * 0.88),
      riskReward: r2((last.c * 0.12) / (last.c * 0.06)),
      reason: `Below a falling 30W MA Rs ${r2(ma)} (${r2(slopePct)}%/20D) and through base support Rs ${r2(baseLo)} — Stage 4, exit / avoid.`
    };
  }
  return null;
}

// ── 2. O'NEIL BASE BREAKOUTS (Cup-with-Handle, Flat Base) ───────────────────
function detectONeilBase(bars) {
  if (bars.length < 60) return null;
  const sl = bars.slice(-140);
  const n = sl.length;
  const last = sl[n - 1];
  const ma50 = smaAt(sl, 50, n - 1);
  const v50 = avgVol(sl, n - 51, n - 2);
  const rvol = v50 > 0 ? last.v / v50 : 1;
  let best = null;

  // Cup with handle
  if (n >= 60) {
    let pi = 0, pH = 0;
    for (let i = 0; i < Math.max(1, n - 30); i++) if (sl[i].h > pH) { pH = sl[i].h; pi = i; }
    let li = pi, lL = Infinity;
    for (let i = pi; i < n - 8; i++) if (sl[i].l < lL) { lL = sl[i].l; li = i; }
    const depth = (pH - lL) / pH;
    if (depth >= 0.12 && depth <= 0.38 && li - pi >= 12 && n - 1 - pi >= 35) {
      let ri = li, rH = 0;
      for (let i = li; i < n; i++) if (sl[i].h > rH) { rH = sl[i].h; ri = i; }
      if (rH >= pH * 0.88) {
        const handleLow = Math.min(...sl.slice(ri).map(b => b.l));
        const handleDepth = (rH - handleLow) / rH;
        const hasHandle = ri <= n - 3 && handleDepth >= 0.02 && handleDepth <= 0.15;
        const pivot = rH;
        const nearPivot = last.c >= pivot * 0.95 && last.c <= pivot * 1.05;
        if ((hasHandle || ri === n - 1 || last.c > pivot) && nearPivot && handleLow > lL * 1.05) {
          const cupVol = avgVol(sl, pi, li);
          const handleVol = ri < n - 1 ? avgVol(sl, ri + 1, n - 1) : cupVol;
          const dry = cupVol > 0 && handleVol < cupVol * 0.9;
          const buy = Math.max(last.c, pivot * 1.001);
          const stop = buy * 0.925;
          const target = buy * 1.22;
          const score = Math.min(96, Math.round(76 + (dry ? 6 : 0) + (last.c > pivot && rvol >= 1.4 ? 8 : 0) + (ma50 && last.c > ma50 ? 4 : 0) + (depth <= 0.3 ? 2 : 0)));
          best = {
            id: 'oneil',
            name: last.c > pivot ? "O'Neil Cup-with-Handle Breakout" : "O'Neil Cup-with-Handle (at Pivot)",
            pdfSource: "O'Neil - How to Make Money in Stocks (Cup & Handle)",
            bias: 'BUY',
            score,
            zone: { pivot: r2(pivot), cupLow: r2(lL), depthPct: r2(depth * 100) },
            entryPrice: r2(buy),
            stopLoss: r2(stop),
            target: r2(target),
            riskReward: r2((target - buy) / (buy - stop)),
            reason: `${r2(depth * 100)}% deep cup, handle ${hasHandle ? r2(handleDepth * 100) + '% pullback' : 'forming'}${dry ? ' on drying volume' : ''}; buy point Rs ${r2(pivot)}${last.c > pivot ? ` cleared on ${r2(rvol)}x volume` : ''}. 7.5% stop, 22% target (sell rules).`
          };
        }
      }
    }
  }

  // Flat base: >=25 bars within 12% depth, tight near high, above 50DMA
  if (!best && n >= 40) {
    const fb = sl.slice(-30);
    const hi = Math.max(...fb.map(b => b.h));
    const lo = Math.min(...fb.map(b => b.l));
    const depth = (hi - lo) / hi;
    if (depth <= 0.12 && last.c >= hi * 0.97 && ma50 && last.c > ma50 && lo > ma50 * 0.93) {
      const buy = Math.max(last.c, hi * 1.001);
      const stop = buy * 0.925;
      const target = buy * 1.2;
      best = {
        id: 'oneil',
        name: last.c > hi * 0.999 ? "O'Neil Flat-Base Breakout" : "O'Neil Flat Base (at Pivot)",
        pdfSource: "O'Neil - How to Make Money in Stocks (Flat Base)",
        bias: 'BUY',
        score: Math.min(93, Math.round(74 + (last.c > hi * 0.999 && rvol >= 1.4 ? 10 : 3) + (depth <= 0.08 ? 5 : 0))),
        zone: { pivot: r2(hi), baseLow: r2(lo), depthPct: r2(depth * 100) },
        entryPrice: r2(buy),
        stopLoss: r2(stop),
        target: r2(target),
        riskReward: r2((target - buy) / (buy - stop)),
        reason: `Tight ${r2(depth * 100)}% flat base over 30 bars above the 50DMA; pivot Rs ${r2(hi)}${rvol >= 1.4 ? ` with ${r2(rvol)}x volume` : ''}. 7.5% stop, 20% target.`
      };
    }
  }
  return best;
}

// ── 3. WYCKOFF RANGE LOGIC: Spring / SOS-LPS / Upthrust ──────────────────────
function detectWyckoffRange(bars) {
  if (bars.length < 95) return null;
  const n = bars.length;
  const last = bars[n - 1];
  const w = bars.slice(n - 80, n - 5);
  const hi = Math.max(...w.map(b => b.h));
  const lo = Math.min(...w.map(b => b.l));
  const heightPct = ((hi - lo) / lo) * 100;
  if (heightPct < 8 || heightPct > 38) return null;
  const v20 = avgVol(w, 0, w.length - 1);
  const priorBars = bars.slice(Math.max(0, n - 130), n - 80);
  const priorAvg = priorBars.length ? priorBars.reduce((s, b) => s + b.c, 0) / priorBars.length : null;
  const priorDown = priorAvg == null || priorAvg >= lo * 1.05;
  const priorUp = priorAvg == null || priorAvg <= hi * 0.95;
  const cands = [];

  // Spring (Phase C): dip below range low that is rejected
  if (priorDown) {
    for (let k = n - 5; k < n; k++) {
      const b = bars[k];
      if (b.l < lo * 0.995 && b.l >= lo * 0.94 && b.c > lo) {
        if (last.c < lo || last.c > lo + (hi - lo) * 0.55) continue;
        const stop = b.l * 0.985;
        const target = hi * 0.98;
        const risk = Math.max(0.5, last.c - stop);
        const rr = (target - last.c) / risk;
        if (rr < 1.8) continue;
        cands.push({
          id: 'wspring',
          name: 'Wyckoff Spring (Phase C)',
          pdfSource: 'Wyckoff - Stock Market Technique / Pruden (Accumulation Spring)',
          bias: 'BUY',
          score: Math.min(95, Math.round(78 + (b.v <= v20 ? 6 : 3) + (last.c > b.h ? 5 : 0) + (rr >= 3 ? 5 : 0))),
          zone: { rangeLow: r2(lo), rangeHigh: r2(hi), springLow: r2(b.l), date: b.date },
          entryPrice: r2(last.c),
          stopLoss: r2(stop),
          target: r2(target),
          riskReward: r2(rr),
          reason: `Spring below ${r2(heightPct)}% range support Rs ${r2(lo)} (low Rs ${r2(b.l)}) rejected on ${b.v <= v20 ? 'low' : 'high'} volume — supply exhausted, targeting range top Rs ${r2(hi)}.`
        });
        break;
      }
    }
  }

  // SOS then Last Point of Support (Phase D): breakout then low-risk back-up to old resistance
  const brk = bars.slice(n - 12, n - 1).some(b => b.c > hi * 1.015 && v20 > 0 && b.v >= v20 * 1.4);
  if (brk && last.c >= hi * 0.97 && last.c <= hi * 1.04 && last.l >= hi * 0.95) {
    const stop = Math.min(...bars.slice(-6).map(b => b.l)) * 0.985;
    const risk = Math.max(0.5, last.c - stop);
    const target = hi + (hi - lo); // Wyckoff cause -> effect (range height projected)
    cands.push({
      id: 'wspring',
      name: 'Wyckoff SOS + Last Point of Support',
      pdfSource: 'Wyckoff - Sign of Strength then back-up (Phase D)',
      bias: 'BUY',
      score: 82,
      zone: { rangeLow: r2(lo), rangeHigh: r2(hi) },
      entryPrice: r2(last.c),
      stopLoss: r2(stop),
      target: r2(target),
      riskReward: r2((target - last.c) / risk),
      reason: `Sign of Strength cleared Rs ${r2(hi)} on volume; price backing up to old resistance (now support). Cause-effect target Rs ${r2(target)} (range height projected).`
    });
  }

  // Upthrust after distribution -> SELL
  if (priorUp) {
    for (let k = n - 5; k < n; k++) {
      const b = bars[k];
      if (b.h > hi * 1.005 && b.h <= hi * 1.06 && b.c < hi && last.c < hi) {
        const stop = b.h * 1.015;
        const target = lo * 1.02;
        const risk = Math.max(0.5, stop - last.c);
        cands.push({
          id: 'wspring',
          name: 'Wyckoff Upthrust (Distribution)',
          pdfSource: 'Wyckoff - Upthrust after Distribution',
          bias: 'SELL',
          score: Math.min(93, Math.round(76 + (b.v >= v20 * 1.3 ? 8 : 3))),
          zone: { rangeLow: r2(lo), rangeHigh: r2(hi), upthrustHigh: r2(b.h), date: b.date },
          entryPrice: r2(last.c),
          stopLoss: r2(stop),
          target: r2(target),
          riskReward: r2((last.c - target) / risk),
          reason: `Upthrust to Rs ${r2(b.h)} failed back under range top Rs ${r2(hi)} — supply overcame demand; exit longs / avoid, downside to Rs ${r2(lo)}.`
        });
        break;
      }
    }
  }

  if (!cands.length) return null;
  cands.sort((a, b) => b.score - a.score);
  return cands[0];
}

// ── 4. WYCKOFF / PRUDEN "9 BUYING TESTS" ─────────────────────────────────────
function detectWyckoffNineTests(bars, benchmarkPct20d = 0) {
  if (bars.length < 100) return null;
  const n = bars.length;
  const last = bars[n - 1];
  const look = Math.min(120, n);
  const hi120 = Math.max(...bars.slice(-look).map(b => b.h));
  const win90 = bars.slice(-90);
  const aVol90 = avgVol(win90, 0, win90.length - 1);
  const minLow90 = Math.min(...win90.map(b => b.l));
  const c20 = bars[n - 21].c;
  const ret20 = c20 > 0 ? ((last.c - c20) / c20) * 100 : 0;
  const sma20 = smaAt(bars, 20, n - 1);
  const sma50 = smaAt(bars, 50, n - 1);

  const tests = [];
  const add = (name, ok) => tests.push({ name, ok: !!ok });

  add('Downside objective reached (>=25% off high)', (hi120 - last.c) / hi120 >= 0.25);

  let sc = false;
  for (let i = n - 90; i < n - 7; i++) {
    const b = bars[i];
    const spr = Math.max(0.01, b.h - b.l);
    if (aVol90 > 0 && b.v >= aVol90 * 2 && (b.c - b.l) / spr >= 0.4 && b.l <= minLow90 * 1.06) {
      const after = Math.min(...bars.slice(i + 1).map(x => x.l));
      if (after >= b.l * 0.97) { sc = true; break; }
    }
  }
  add('Preliminary support / selling climax / secondary test', sc);

  let upV = 0, upC = 0, dnV = 0, dnC = 0;
  for (let i = n - 20; i < n; i++) {
    if (bars[i].c >= bars[i - 1].c) { upV += bars[i].v; upC++; } else { dnV += bars[i].v; dnC++; }
  }
  add('Activity bullish (up-volume > down-volume)', upC > 0 && dnC > 0 && upV / upC > dnV / dnC);
  add('Stock stronger than the market', ret20 >= benchmarkPct20d);

  const b40 = bars.slice(-40);
  const h40 = Math.max(...b40.map(b => b.h)), l40 = Math.min(...b40.map(b => b.l));
  add('Base forming enough cause (tight 40-bar range)', (h40 - l40) / l40 <= 0.3);
  add('Trend line / swing high broken', last.c > Math.max(...bars.slice(n - 16, n - 1).map(b => b.c)) || (sma50 != null && last.c > sma50));

  const m1 = Math.min(...bars.slice(n - 30, n - 20).map(b => b.l));
  const m2 = Math.min(...bars.slice(n - 20, n - 10).map(b => b.l));
  const m3 = Math.min(...bars.slice(n - 10).map(b => b.l));
  add('Higher lows (bullish price action)', m2 > m1 * 0.998 && m3 > m2 * 0.998);

  const stop = Math.min(...bars.slice(-10).map(b => b.l)) * 0.985;
  const risk = last.c - stop;
  const objective = hi120 * 0.97;
  add('3:1 reward-to-risk available', risk > 0 && (objective - last.c) / risk >= 3);
  add('Timing: above 20DMA and market not collapsing', sma20 != null && last.c > sma20 && benchmarkPct20d > -8);

  const passed = tests.filter(t => t.ok).length;
  if (passed < 7 || !(risk > 0)) return null;
  const target = objective > last.c + risk ? objective : last.c + risk * 3;
  return {
    id: 'wtests',
    name: `Wyckoff 9 Buying Tests (${passed}/9)`,
    pdfSource: 'Pruden / Wyckoff - Nine Tests for Buying',
    bias: 'BUY',
    score: Math.min(95, 66 + passed * 3),
    tests,
    entryPrice: r2(last.c),
    stopLoss: r2(stop),
    target: r2(target),
    riskReward: r2((target - last.c) / risk),
    reason: `Passed ${passed}/9: ${tests.filter(t => t.ok).map(t => t.name.split(' (')[0]).join('; ')}.${tests.some(t => !t.ok) ? ' Missing: ' + tests.filter(t => !t.ok).map(t => t.name.split(' (')[0]).join('; ') + '.' : ''}`
  };
}

module.exports = {
  positionRisk,
  detectWeinsteinStage,
  detectONeilBase,
  detectWyckoffRange,
  detectWyckoffNineTests
};
