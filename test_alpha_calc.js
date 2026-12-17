const fs = require('fs');

// Mock candles data
const mockCandles = [
  { time: '2026-10-15', open: 300, high: 325, low: 295, close: 320, volume: 50000 },
  { time: '2026-10-16', open: 320, high: 330, low: 310, close: 315, volume: 42000 },
  { time: '2026-10-17', open: 315, high: 318, low: 305, close: 308, volume: 35000 },
  { time: '2026-10-18', open: 308, high: 322, low: 306, close: 320, volume: 48000 },
  { time: '2026-10-19', open: 320, high: 325, low: 315, close: 318, volume: 22000 },
  { time: '2026-10-20', open: 318, high: 322, low: 317, close: 321, volume: 14000 }, // Volume dry up!
  { time: '2026-10-21', open: 321, high: 338, low: 320, close: 336, volume: 95000 }  // Pocket Pivot breakout!
];

function calcWallStreetAlpha(c, sym) {
  if (!c || c.length < 5) {
    return {
      score: 50,
      grade: 'B',
      setup: 'Consolidation',
      vcp: { active: false, stage: 'Building Base', vdu: false },
      wyckoff: 'Phase B (Absorption)',
      vsa: 'Normal Volume',
      pocketPivot: false,
      buyZone: 'Rs 300 – Rs 305',
      sl: 'Rs 290 (-3.3%)',
      tp1: 'Rs 320 (+6.7%)',
      tp2: 'Rs 340 (+13.3%)',
      rr: '1 : 2.0 R:R'
    };
  }

  const n = c.length;
  const curP = c[n - 1].close;
  const curV = c[n - 1].volume;
  const avgV = c.slice(-10).reduce((s, x) => s + x.volume, 0) / Math.min(10, n);

  // VCP Contraction detection
  const high20 = Math.max(...c.slice(-20).map(x => x.high));
  const low20 = Math.min(...c.slice(-20).map(x => x.low));
  const spread20 = (high20 - low20) / low20;

  const high5 = Math.max(...c.slice(-5).map(x => x.high));
  const low5 = Math.min(...c.slice(-5).map(x => x.low));
  const spread5 = (high5 - low5) / low5;

  const isVcp = spread5 < spread20 * 0.65;
  const isVdu = c[n - 2] && c[n - 2].volume < avgV * 0.75;
  
  // Pocket pivot detection: up bar with volume > max down volume of past 10 days
  const downVols = c.slice(-10, -1).filter(x => x.close < x.open).map(x => x.volume);
  const maxDownVol = downVols.length ? Math.max(...downVols) : avgV;
  const isPocketPivot = curP > c[n - 1].open && curV > maxDownVol && curV > avgV * 1.2;

  // Wyckoff Spring or SOS
  const prevLow = c.slice(-10, -2).map(x => x.low);
  const minPrevLow = prevLow.length ? Math.min(...prevLow) : low5;
  const isSpring = c[n - 1].low < minPrevLow && curP > minPrevLow;
  const isSos = curP > high5 * 0.99 && curV > avgV * 1.4;

  let score = 45;
  if (isVcp) score += 20;
  if (isVdu) score += 15;
  if (isPocketPivot) score += 20;
  if (isSos) score += 15;
  if (isSpring) score += 10;
  if (curP >= high20 * 0.95) score += 10; // Near 52-week / recent highs

  score = Math.min(98, Math.max(25, score));

  let grade = score >= 85 ? 'A+' : (score >= 70 ? 'A' : (score >= 50 ? 'B+' : 'B'));
  let setup = isPocketPivot ? '🚀 Pocket Pivot Volume Breakout' :
              (isSos ? '⚡ Wyckoff Sign of Strength (SOS)' :
              (isSpring ? '🌱 Wyckoff Phase C Spring' :
              (isVcp ? '🎯 Minervini VCP Stage 2 Contraction' : '⚖️ Institutional Base Accumulation')));

  const pivot = Math.round(high5 * 100) / 100;
  const buyMin = Math.round(curP * 0.995 * 100) / 100;
  const buyMax = Math.round(Math.max(curP * 1.015, pivot * 1.01) * 100) / 100;

  const riskPerShare = Math.max(curP * 0.028, (curP - low5 * 0.99));
  const stopLoss = Math.round((curP - riskPerShare) * 100) / 100;
  const slPct = (((stopLoss - curP) / curP) * 100).toFixed(1);

  const tp1 = Math.round((curP + riskPerShare * 2) * 100) / 100;
  const tp1Pct = (((tp1 - curP) / curP) * 100).toFixed(1);

  const tp2 = Math.round((curP + riskPerShare * 3.5) * 100) / 100;
  const tp2Pct = (((tp2 - curP) / curP) * 100).toFixed(1);

  return {
    score,
    grade,
    setup,
    curP,
    pivot,
    buyZone: `Rs ${buyMin} – Rs ${buyMax}`,
    sl: `Rs ${stopLoss} (${slPct}%)`,
    tp1: `Rs ${tp1} (+${tp1Pct}%)`,
    tp2: `Rs ${tp2} (+${tp2Pct}%)`,
    rr: '1 : 3.5 R:R',
    riskPerShare,
    vcp: { active: isVcp, vdu: isVdu, spread20: (spread20*100).toFixed(1), spread5: (spread5*100).toFixed(1) },
    wyckoff: isSos ? 'Phase D (SOS Breakout)' : (isSpring ? 'Phase C (Spring Shakeout)' : 'Phase B (Absorption)'),
    pocketPivot: isPocketPivot
  };
}

const res = calcWallStreetAlpha(mockCandles, 'NICA');
console.log('Calculation Result:', res);
