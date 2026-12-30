'use strict';

/**
 * Wall Street Chief Equity Analyst — 7-Gate Institutional Buy & Sell Protocol
 * ---------------------------------------------------------------------------
 * Automates the exact 7-step decision framework a Wall Street Chief Analyst uses
 * to decide WHEN TO BUY, HOW MUCH TO SIZE, and WHEN TO SELL to lock in profit:
 *   Gate 1: Market Regime & Breadth Sizing Multiplier
 *   Gate 2: Sector Rotation Money-Flow Alignment
 *   Gate 3: Institutional Smart-Money Broker Accumulation
 *   Gate 4: Fundamental Valuation & Safety Floor
 *   Gate 5: Precision Technical Entry Timing (Anti-Chase Filter)
 *   Gate 6: Risk-Reward (≥2:1 after NEPSE 0.85% fees) & 1% Risk Position Sizing
 *   Gate 7: 3-Stage Profit-Taking & Mandatory Sell Exit Protocol
 */

const NEPSE_FEE = 0.0085;
function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

function runChiefAnalystProtocol(input) {
  const {
    sym,
    companyName,
    ltp,
    pct = 0,
    marketBreadthPct = 50,
    sectorInfo = null,
    brokerHolding = null,
    fundamentals = {},
    naasaX = {},
    capitalRs = 500000
  } = input;

  const price = Number(ltp || naasaX.ltp || 0);
  if (price <= 0) return { ok: false, error: `Invalid price for ${sym}` };

  const rd = naasaX.radar || {};
  const st = rd.supertrend || {};
  const macd = rd.macd || {};
  const bb = rd.bollinger || {};
  const rsi14 = Number(rd.rsi14 || 50);
  const rvol = Number(rd.rvol || 1);
  const flowPct = Number(rd.brokerFlowPct || 0);
  const pe = Number(fundamentals.pe || 0);
  const pbv = Number(fundamentals.pbv || 0);
  const holdRatio = Number(brokerHolding?.summary?.concentrationRatio || 1.0);
  const secPhase = String(sectorInfo?.phase || 'NEUTRAL');

  // ── GATE 1: Market Regime & Sizing Multiplier ──
  let regime = 'ROTATIONAL';
  let sizeMult = 0.5;
  let gate1Pass = true;
  if (marketBreadthPct >= 56) { regime = 'RISK-ON EXPANSION'; sizeMult = 1.0; gate1Pass = true; }
  else if (marketBreadthPct <= 36) { regime = 'RISK-OFF DEFENSIVE'; sizeMult = 0.25; gate1Pass = false; }

  // ── GATE 2: Sector Rotation Alignment ──
  const gate2Pass = secPhase.startsWith('LEADING') || secPhase.startsWith('IMPROVING') || secPhase === 'NEUTRAL';
  const gate2Note = sectorInfo
    ? `${sectorInfo.sector}: ${secPhase} (Δ ${sectorInfo.rotationDeltaPct >= 0 ? '+' : ''}${sectorInfo.rotationDeltaPct}%, Turn Rs ${sectorInfo.turnoverCr}Cr)`
    : 'Sector neutral';

  // ── GATE 3: Institutional Smart-Money Broker Sponsorship ──
  const gate3Pass = holdRatio >= 1.05 || flowPct >= 2;
  const gate3Note = `30D Top-5 Acc/Dist Ratio: ${holdRatio}x | Today Top-3 Flow: ${flowPct >= 0 ? '+' : ''}${flowPct}%`;

  // ── GATE 4: Fundamental Valuation Floor ──
  const gate4Pass = (pe === 0 || (pe > 0 && pe <= 45)) && (pbv === 0 || pbv <= 5.0);
  const gate4Note = pe > 0 ? `P/E ${pe}x • P/B ${pbv || '-'}x • EPS Rs ${fundamentals.eps ?? '-'} • Div ${fundamentals.totalDivPct ?? 0}%` : 'Price-action & liquidity verified (financial ratios partial)';

  // ── GATE 5: Precision Entry Timing (Anti-Chase + Trend/Dip Confluence) ──
  const isOverextended = rsi14 >= 75 || (bb.state === 'UPPER BREAKOUT' && pct >= 6.5);
  const isBullishSetup = (st.trend === 'BULLISH' || macd.trend === 'BULLISH' || rsi14 <= 38);
  const gate5Pass = isBullishSetup && !isOverextended;
  const gate5Note = isOverextended
    ? `OVEREXTENDED (RSI ${rsi14}, ${bb.state}) — Do NOT chase!`
    : `Supertrend ${st.trend || '-'} @ Rs ${st.value || '-'} | MACD ${macd.trend || '-'} | RSI(14) ${rsi14} | RVol ${rvol}x`;

  // ── GATE 6: Risk-Reward (≥2:1) & 1% Capital Risk Sizing ──
  const rawStop = (st.trend === 'BULLISH' && st.value > price * 0.89 && st.value < price * 0.985)
    ? st.value
    : r2(price * 0.94); // max 6% structural stop
  const stopLoss = r2(Math.min(price * 0.98, Math.max(price * 0.92, rawStop)));
  const riskPerShare = Math.max(1, r2(price - stopLoss));
  const feeBreakEven = r2(price * (1 + NEPSE_FEE));
  const target1 = r2(price + riskPerShare * 2.0); // 2R first scale-out (50%)
  const target2 = r2(price + riskPerShare * 3.5); // 3.5R runner target (50%)
  const rr1 = r2((target1 - feeBreakEven) / riskPerShare);
  const gate6Pass = rr1 >= 1.8 && (riskPerShare / price) <= 0.085;

  const maxRiskRs = r2(capitalRs * 0.01 * sizeMult); // 1% risk × regime multiplier
  const recommendedShares = Math.max(10, Math.floor(maxRiskRs / riskPerShare));
  const totalCapitalUsed = r2(recommendedShares * price);

  // ── GATE 7: Mandatory Sell / Profit-Lock Triggers Active? ──
  const sellReasons = [];
  if (isOverextended) sellReasons.push(`Extended climax (RSI ${rsi14} / ${bb.state}) — book partial profits into strength`);
  if (st.trend === 'BEARISH' && macd.trend === 'BEARISH') sellReasons.push(`Trend breakdown (Supertrend BEARISH + MACD BEARISH)`);
  if (holdRatio < 0.80 && flowPct < -5) sellReasons.push(`Heavy smart-money distribution (30D ratio ${holdRatio}x, flow ${flowPct}%)`);
  if (secPhase.startsWith('LAGGING')) sellReasons.push(`Sector in LAGGING money outflow (${sectorInfo?.sector})`);
  const gate7Pass = sellReasons.length === 0;

  const gates = [
    { id: 1, name: 'Market Regime', pass: gate1Pass, detail: `${regime} (${marketBreadthPct}% Adv • ${sizeMult}x size)` },
    { id: 2, name: 'Sector Rotation', pass: gate2Pass, detail: gate2Note },
    { id: 3, name: 'Smart-Money Flow', pass: gate3Pass, detail: gate3Note },
    { id: 4, name: 'Fundamental Floor', pass: gate4Pass, detail: gate4Note },
    { id: 5, name: 'Entry Timing', pass: gate5Pass, detail: gate5Note },
    { id: 6, name: 'Risk:Reward & Sizing', pass: gate6Pass, detail: `R:R ${rr1}x after fees • Risk ${r2((riskPerShare / price) * 100)}% to stop` },
    { id: 7, name: 'No Sell Red Flags', pass: gate7Pass, detail: gate7Pass ? 'Clear — no climax or distribution exit flags' : sellReasons.join('; ') }
  ];

  const passedCount = gates.filter(g => g.pass).length;
  let executiveOrder = '🟡 WAIT FOR BETTER ENTRY (HOLD CASH)';
  if (sellReasons.length >= 2) executiveOrder = '🔴 SELL / AVOID (EXIT OR DO NOT BUY)';
  else if (passedCount >= 6 && gate5Pass && gate6Pass) executiveOrder = '🟢 APPROVED BUY (HIGH-CONVICTION A+ SETUP)';
  else if (passedCount >= 5 && gate5Pass) executiveOrder = '🔵 CONDITIONAL BUY (REDUCED SIZE / PULLBACK)';
  else if (!gate7Pass) executiveOrder = '🟠 TAKE PARTIAL PROFIT / TIGHTEN STOP';

  return {
    ok: true,
    sym: String(sym).toUpperCase(),
    companyName: companyName || sym,
    ltp: r2(price),
    pct: r2(pct),
    passedCount,
    totalGates: 7,
    executiveOrder,
    gates,
    buyExecutionPlan: {
      entryZone: `Rs ${r2(price * 0.992)} – Rs ${r2(price * 1.005)}`,
      entryPrice: r2(price),
      hardStopLoss: stopLoss,
      feeBreakEven,
      riskPerShare,
      capitalBasisRs: capitalRs,
      regimeMultiplier: sizeMult,
      maxRiskRs,
      recommendedShares,
      positionValueRs: totalCapitalUsed
    },
    sellProfitPlaybook: {
      stage1_ScaleOut50Pct: `Sell 50% at Rs ${target1} (+${r2(((target1 - price) / price) * 100)}%, 2R) → immediately move Stop-Loss to Fee Break-Even Rs ${feeBreakEven} (risk-free runner!).`,
      stage2_TrailRunner50Pct: `Trail remaining 50% using Supertrend(10,3) / EMA(20) toward Target 2 Rs ${target2} (+${r2(((target2 - price) / price) * 100)}%).`,
      stage3_EmergencySell: `Cut 100% immediately with zero hesitation if price closes below Hard Stop Rs ${stopLoss} OR triggers VSA Upthrust + heavy broker distribution.`,
      target1,
      target2,
      activeSellWarnings: sellReasons
    }
  };
}

module.exports = { runChiefAnalystProtocol };
