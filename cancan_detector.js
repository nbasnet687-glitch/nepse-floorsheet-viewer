'use strict';

/**
 * Naasa Workshop "CAN CAN" Method Detector (RTM Supply/Demand + Compression)
 * --------------------------------------------------------------------------
 * Faithfully implements Pages 148–160 of Naasa Securities InhouseWorkshop-day2.pdf:
 *
 *   BULLISH CAN CAN (DEMAND — BUY):
 *     1. Authentic Supply / Resistance line formed
 *     2. Fresh Demand Zone (Base) formed below it
 *     3. Strong Departure (D > S): climactic rally engulfs/breaks Resistance & makes swing high
 *     4. Weak / Compressed Arrival (CP): slower, lower-momentum pullback back to the Demand Zone (FTB)
 *     5. Entry at Demand Zone Proximal Line, Hard Stop below Distal Line, Target at Upper Supply Peak (≥1:3 R:R)
 *
 *   BEARISH CAN CAN (SUPPLY — SELL / AVOID):
 *     1. Authentic Demand Zone (RBR-ADZ) formed
 *     2. Strong Reversal Drop engulfs/breaks Demand Zone downward, leaving CAN CAN Supply at top
 *     3. Weak / Compressed Arrival (CP up) back into the CAN CAN Supply Zone -> Sell / Rejection warning
 */

function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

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

function detectCanCanOnSymbol(sym, rawCandles, meta = {}) {
  const symbol = String(sym || '').toUpperCase();
  const candles = normalizeCandles(rawCandles);
  if (candles.length < 45) return null;

  // Scan the most recent 180 daily bars (~9 months) for fresh, active CAN CAN zones
  const bars = candles.slice(-180);
  const n = bars.length;
  const last = bars[n - 1];
  const ltp = r2(meta.ltp || last.c);

  let bestBull = null;
  let bestBear = null;

  // ── 1. DETECT BULLISH CAN CAN (DEMAND ZONE + STRONG DEPARTURE + COMPRESSED ARRIVAL) ──
  // Look for a strong departure base (idxBase) that broke prior resistance and peaked at idxPeak
  for (let idxBase = 15; idxBase < n - 12; idxBase++) {
    // Check if idxBase is a local swing low (Demand Zone origin)
    const winLo = Math.min(...bars.slice(idxBase - 5, idxBase + 4).map(b => b.l));
    if (bars[idxBase].l > winLo * 1.012) continue;

    // Prior Authentic Supply / Resistance before the base
    const priorRes = Math.max(...bars.slice(Math.max(0, idxBase - 25), idxBase - 2).map(b => b.h));
    if (priorRes <= 0) continue;

    // Find the Strong Departure peak within 4..26 bars after idxBase
    let peakIdx = idxBase;
    let peakHigh = bars[idxBase].h;
    const maxDepEnd = Math.min(n - 6, idxBase + 26);
    for (let j = idxBase + 2; j <= maxDepEnd; j++) {
      if (bars[j].h > peakHigh) { peakHigh = bars[j].h; peakIdx = j; }
    }

    const depBars = peakIdx - idxBase;
    if (depBars < 3 || depBars > 25) continue;
    const depGainPct = ((peakHigh - bars[idxBase].l) / bars[idxBase].l) * 100;
    const brokeResistance = peakHigh > priorRes * 1.015; // Engulfed / broke Authentic Supply (D > S)!
    if (!brokeResistance || depGainPct < 10) continue;

    // Demand Zone (Proximal = top of base candle body/high, Distal = base low)
    const baseSlice = bars.slice(Math.max(0, idxBase - 1), idxBase + 2);
    const distal = Math.min(...baseSlice.map(b => b.l));
    const proximal = Math.min(
      distal * 1.055,
      Math.max(...baseSlice.map(b => Math.max(b.o, b.c)))
    );

    // Arrival Phase: from peakIdx to current bar (n - 1)
    const arrBars = (n - 1) - peakIdx;
    if (arrBars < Math.max(5, Math.floor(depBars * 0.8))) continue; // Arrival should be slower / compressed vs departure!

    // Check zone freshness (did price already crash far below distal?)
    const arrSlice = bars.slice(peakIdx + 1);
    const minDuringArrival = Math.min(...arrSlice.map(b => b.l));
    if (minDuringArrival < distal * 0.94) continue; // Zone was broken/invalidated

    // Check if current price is AT or APPROACHING the Fresh Demand Zone (within -2% to +7% of proximal)
    const distFromProxPct = ((ltp - proximal) / proximal) * 100;
    if (distFromProxPct < -2.5 || distFromProxPct > 7.5) continue;

    // Compression (CP) quality: compare departure speed vs arrival speed + volume decay
    const depSpeed = depGainPct / depBars;
    const arrDropPct = ((peakHigh - ltp) / peakHigh) * 100;
    const arrSpeed = arrDropPct / Math.max(1, arrBars);
    const isCompressed = arrSpeed < depSpeed * 0.85;

    const depAvgVol = bars.slice(idxBase, peakIdx + 1).reduce((s, b) => s + b.v, 0) / Math.max(1, depBars + 1);
    const arrAvgVol = arrSlice.reduce((s, b) => s + b.v, 0) / Math.max(1, arrSlice.length);
    const volCompressed = depAvgVol > 0 ? (arrAvgVol < depAvgVol * 0.95) : false;

    // Check if price just reacted / kicked off the Demand Zone (bullish candle or lower wick rejection)
    const reacted = (last.c > last.o && last.l <= proximal * 1.02) || (bars[n - 2] && bars[n - 2].l <= proximal * 1.02 && last.c > bars[n - 2].c);

    const stopLoss = r2(distal * 0.985);
    const target = r2(peakHigh * 0.97); // Upper Supply Zone
    const risk = Math.max(0.5, ltp - stopLoss);
    const rr = r2((target - ltp) / risk);
    if (rr < 1.6) continue;

    let score = 62;
    if (isCompressed) score += 12;
    if (volCompressed) score += 8;
    if (reacted) score += 10;
    if (rr >= 3.0) score += 6;
    if (Number(meta.brokerFlowPct || 0) >= 2) score += 5;
    score = Math.min(99, score);

    if (!bestBull || score > bestBull.score) {
      bestBull = {
        sym: symbol,
        name: meta.name || symbol,
        type: 'BULLISH_CANCAN',
        bias: 'BUY',
        label: reacted ? '🟢 BULLISH CAN CAN (KICKING OFF DEMAND!)' : '🟢 BULLISH CAN CAN (AT DEMAND ZONE — FTB)',
        date: last.date,
        ltp,
        pct: r2(meta.pct || 0),
        turnoverCr: r2(meta.turnoverCr || 0),
        brokerFlowPct: r2(meta.brokerFlowPct || 0),
        score,
        resistanceBroken: r2(priorRes),
        demandZone: { proximal: r2(proximal), distal: r2(distal), baseDate: bars[idxBase].date },
        departure: { gainPct: r2(depGainPct), bars: depBars, peakHigh: r2(peakHigh), peakDate: bars[peakIdx].date },
        arrival: { bars: arrBars, isCompressed, volCompressed, distFromProxPct: r2(distFromProxPct) },
        tradePlan: {
          entryPrice: ltp,
          stopLoss,
          target1: r2(ltp + risk * 2.0),
          targetSupply: target,
          riskReward: rr
        },
        summary: `Broke Supply Rs ${r2(priorRes)} with +${r2(depGainPct)}% strong departure (${depBars}D) to Rs ${r2(peakHigh)}, then ${isCompressed ? 'compressed weakly' : 'retraced'} (${arrBars}D) back to Fresh Demand Zone Rs ${r2(distal)}–${r2(proximal)} (R:R ${rr}x).`
      };
    }
  }

  // ── 2. DETECT BEARISH CAN CAN (SUPPLY ZONE + STRONG DROP + COMPRESSED ARRIVAL UP) ──
  for (let idxTop = 15; idxTop < n - 12; idxTop++) {
    const winHi = Math.max(...bars.slice(idxTop - 5, idxTop + 4).map(b => b.h));
    if (bars[idxTop].h < winHi * 0.988) continue;

    const priorDem = Math.min(...bars.slice(Math.max(0, idxTop - 25), idxTop - 2).map(b => b.l));
    if (priorDem <= 0) continue;

    let lowIdx = idxTop;
    let troughLow = bars[idxTop].l;
    const maxDropEnd = Math.min(n - 6, idxTop + 26);
    for (let j = idxTop + 2; j <= maxDropEnd; j++) {
      if (bars[j].l < troughLow) { troughLow = bars[j].l; lowIdx = j; }
    }

    const dropBars = lowIdx - idxTop;
    if (dropBars < 3 || dropBars > 25) continue;
    const dropPct = ((bars[idxTop].h - troughLow) / bars[idxTop].h) * 100;
    const brokeDemand = troughLow < priorDem * 0.985;
    if (!brokeDemand || dropPct < 10) continue;

    const topSlice = bars.slice(Math.max(0, idxTop - 1), idxTop + 2);
    const supDistal = Math.max(...topSlice.map(b => b.h));
    const supProximal = Math.max(supDistal * 0.945, Math.min(...topSlice.map(b => Math.min(b.o, b.c))));

    const arrBars = (n - 1) - lowIdx;
    if (arrBars < Math.max(5, Math.floor(dropBars * 0.8))) continue;

    const arrSlice = bars.slice(lowIdx + 1);
    const maxDuringArr = Math.max(...arrSlice.map(b => b.h));
    if (maxDuringArr > supDistal * 1.05) continue; // Supply broken

    const distToSupPct = ((supProximal - ltp) / supProximal) * 100;
    if (distToSupPct < -3.0 || distToSupPct > 6.5) continue;

    let score = 65 + (arrBars > dropBars ? 14 : 0) + (Number(meta.brokerFlowPct || 0) < 0 ? 10 : 0);
    score = Math.min(98, score);

    if (!bestBear || score > bestBear.score) {
      bestBear = {
        sym: symbol,
        name: meta.name || symbol,
        type: 'BEARISH_CANCAN',
        bias: 'SELL',
        label: '🔴 BEARISH CAN CAN (AT SUPPLY ZONE — SELL / AVOID)',
        date: last.date,
        ltp,
        pct: r2(meta.pct || 0),
        turnoverCr: r2(meta.turnoverCr || 0),
        brokerFlowPct: r2(meta.brokerFlowPct || 0),
        score,
        demandBroken: r2(priorDem),
        supplyZone: { proximal: r2(supProximal), distal: r2(supDistal), topDate: bars[idxTop].date },
        summary: `Engulfed Demand Rs ${r2(priorDem)} with -${r2(dropPct)}% drop (${dropBars}D), now compressed up (${arrBars}D) into CAN CAN Supply Zone Rs ${r2(supProximal)}–${r2(supDistal)} — high rejection risk!`
      };
    }
  }

  return bestBull || bestBear;
}

module.exports = { detectCanCanOnSymbol };
