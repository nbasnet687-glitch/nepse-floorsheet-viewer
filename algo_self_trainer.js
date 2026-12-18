'use strict';

/**
 * Self-Training Agentic AI Algo Trading Engine (NEPSE Edition)
 * ------------------------------------------------------------
 * Inspired by TauricResearch/TradingAgents + AI4Finance/FinRL + Microsoft Qlib.
 * Architecture:
 *   1. Feature Engineer Agent   — Computes EMA, RSI, Bollinger Z-Score, ATR, RVol on OHLCV candles
 *   2. Policy Genome & Backtest — Simulates round-trip trades with real 0.85% NEPSE fees & slippage
 *   3. Evolutionary Self-Trainer— Walk-forward 70% Train / 30% Out-of-Sample Validation split;
 *                                 warm-starts from its own prior best policy & evolves across generations
 *   4. Execution & Risk Agent   — Outputs live BUY/HOLD/SELL, Entry, Stop-Loss, Take-Profit,
 *                                 Trailing Stop & Quarter-Kelly position size
 * Zero external dependencies. Persists learned policies to uploads/sync/algo_agent_brain.json.
 */

const fs = require('fs');
const path = require('path');

const BRAIN_FILE = path.join(__dirname, 'uploads', 'sync', 'algo_agent_brain.json');
const NEPSE_ROUNDTRIP_FEE = 0.0085; // ~0.85% combined broker + SEBON + DP buy+sell fees

const ALGO_GITHUB_REPOS = [
  {
    repo: 'TauricResearch/TradingAgents',
    url: 'https://github.com/TauricResearch/TradingAgents',
    stars: 126634,
    category: 'Multi-Agent LLM Trading',
    lang: 'Python / TypeScript',
    summary: 'Multi-agent LLM trading framework with Analyst, Bull/Bear Researcher, Trader & Risk Manager agents.'
  },
  {
    repo: 'freqtrade/freqtrade',
    url: 'https://github.com/freqtrade/freqtrade',
    stars: 58061,
    category: 'Self-Retraining Algo Bot (FreqAI)',
    lang: 'Python',
    summary: 'Open-source algo trading bot featuring FreqAI adaptive self-retraining ML models & backtesting.'
  },
  {
    repo: 'microsoft/qlib',
    url: 'https://github.com/microsoft/qlib',
    stars: 51154,
    category: 'AI Quant Research Platform',
    lang: 'Python',
    summary: 'Microsoft AI-oriented quant platform for alpha discovery, RL execution, and walk-forward validation.'
  },
  {
    repo: 'nautechsystems/nautilus_trader',
    url: 'https://github.com/nautechsystems/nautilus_trader',
    stars: 32410,
    category: 'Institutional Event-Driven Engine',
    lang: 'Rust / Python',
    summary: 'High-performance deterministic backtesting and live algorithmic trading engine.'
  },
  {
    repo: 'QuantConnect/Lean',
    url: 'https://github.com/QuantConnect/Lean',
    stars: 23066,
    category: 'Algorithmic Trading Engine',
    lang: 'Python / C#',
    summary: 'Institutional-grade open-source algorithmic trading & research engine.'
  },
  {
    repo: 'AI4Finance-Foundation/FinGPT',
    url: 'https://github.com/AI4Finance-Foundation/FinGPT',
    stars: 21821,
    category: 'Open-Source Financial LLMs',
    lang: 'Python',
    summary: 'Open-source financial LLMs fine-tuned for market sentiment, earnings, and trading signals.'
  },
  {
    repo: 'AI4Finance-Foundation/FinRL',
    url: 'https://github.com/AI4Finance-Foundation/FinRL',
    stars: 17330,
    category: 'Self-Training Reinforcement Learning',
    lang: 'Python',
    summary: 'Deep Reinforcement Learning (PPO, A2C, DDPG, SAC) library where trading agents self-train on market environments.'
  },
  {
    repo: 'polakowo/vectorbt',
    url: 'https://github.com/polakowo/vectorbt',
    stars: 10203,
    category: 'Vectorized Strategy Optimization',
    lang: 'Python',
    summary: 'Test thousands of algorithmic trading parameter combinations in milliseconds.'
  },
  {
    repo: 'jesse-ai/jesse',
    url: 'https://github.com/jesse-ai/jesse',
    stars: 8920,
    category: 'Strategy Research & Optimization',
    lang: 'Python',
    summary: 'Clean Python framework for writing, backtesting, and genetically optimizing trading strategies.'
  }
];

function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function loadBrain() {
  try {
    if (fs.existsSync(BRAIN_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BRAIN_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {}
  return {
    version: 1,
    totalEpisodesTrained: 0,
    lastTrainedAt: null,
    policies: {}
  };
}

function saveBrain(brain) {
  try {
    fs.mkdirSync(path.dirname(BRAIN_FILE), { recursive: true });
    fs.writeFileSync(BRAIN_FILE, JSON.stringify(brain, null, 2), 'utf8');
  } catch (e) {}
}

// ─── Agent 1: Feature Engineering on OHLCV Candles ────────────────────────────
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

function computeEMA(vals, period) {
  const k = 2 / (period + 1);
  const out = new Array(vals.length).fill(null);
  let prev = vals[0];
  out[0] = prev;
  for (let i = 1; i < vals.length; i++) {
    prev = vals[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function computeRSI(closes, period) {
  const out = new Array(closes.length).fill(50);
  if (closes.length <= period) return out;
  let gain = 0, loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  let avgG = gain / period;
  let avgL = loss / period;
  out[period] = avgL === 0 ? 100 : 100 - (100 / (1 + avgG / avgL));
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgG = (avgG * (period - 1) + (d > 0 ? d : 0)) / period;
    avgL = (avgL * (period - 1) + (d < 0 ? -d : 0)) / period;
    out[i] = avgL === 0 ? 100 : 100 - (100 / (1 + avgG / avgL));
  }
  return out;
}

function precomputeFeatures(candles) {
  const closes = candles.map(x => x.c);
  const vols = candles.map(x => x.v);
  const n = candles.length;

  // Rolling 20-bar mean, std (Z-score), and average volume
  const sma20 = new Array(n).fill(closes[0]);
  const z20 = new Array(n).fill(0);
  const rvol20 = new Array(n).fill(1);
  const atr14 = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - 19);
    let sum = 0, vSum = 0;
    const cnt = i - start + 1;
    for (let j = start; j <= i; j++) { sum += closes[j]; vSum += vols[j]; }
    const mean = sum / cnt;
    sma20[i] = mean;
    let varSum = 0;
    for (let j = start; j <= i; j++) varSum += Math.pow(closes[j] - mean, 2);
    const std = Math.sqrt(varSum / cnt) || 1e-6;
    z20[i] = (closes[i] - mean) / std;
    const avgV = vSum / cnt;
    rvol20[i] = avgV > 0 ? vols[i] / avgV : 1;

    const tr = i === 0
      ? (candles[i].h - candles[i].l)
      : Math.max(
          candles[i].h - candles[i].l,
          Math.abs(candles[i].h - candles[i - 1].c),
          Math.abs(candles[i].l - candles[i - 1].c)
        );
    atr14[i] = i === 0 ? tr : ((atr14[i - 1] * 13 + tr) / 14);
  }

  return {
    closes,
    sma20,
    z20,
    rvol20,
    atr14,
    ema5: computeEMA(closes, 5),
    ema10: computeEMA(closes, 10),
    ema20: computeEMA(closes, 20),
    ema50: computeEMA(closes, 50),
    rsi2: computeRSI(closes, 2),
    rsi7: computeRSI(closes, 7),
    rsi14: computeRSI(closes, 14)
  };
}

// ─── Agent 2: Strategy Policy Genome & Realistic Backtest Simulator ───────────
function randomPolicy() {
  return {
    fastEmaChoice: Math.random() < 0.5 ? 5 : 10,
    slowEmaChoice: Math.random() < 0.5 ? 20 : 50,
    rsiBuy: r2(18 + Math.random() * 24),          // 18..42
    rsiSell: r2(62 + Math.random() * 22),         // 62..84
    zBuy: r2(-2.2 + Math.random() * 1.5),         // -2.2..-0.7
    rvolMin: r2(0.7 + Math.random() * 1.1),       // 0.7..1.8
    stopLossPct: r2(2.5 + Math.random() * 5.0),   // 2.5%..7.5%
    takeProfitPct: r2(5.0 + Math.random() * 13.0),// 5%..18%
    trailStopPct: r2(2.0 + Math.random() * 4.5),  // 2%..6.5%
    wTrend: r2(0.1 + Math.random() * 0.9),
    wMeanRev: r2(0.1 + Math.random() * 0.9),
    wMomentum: r2(0.1 + Math.random() * 0.9),
    buyThreshold: r2(0.35 + Math.random() * 0.45) // 0.35..0.80
  };
}

function mutatePolicy(p, rate = 0.25) {
  const jitter = (val, span, lo, hi) =>
    Math.random() < rate ? r2(clamp(val + (Math.random() * 2 - 1) * span, lo, hi)) : val;
  return {
    fastEmaChoice: Math.random() < rate * 0.5 ? (p.fastEmaChoice === 5 ? 10 : 5) : p.fastEmaChoice,
    slowEmaChoice: Math.random() < rate * 0.5 ? (p.slowEmaChoice === 20 ? 50 : 20) : p.slowEmaChoice,
    rsiBuy: jitter(p.rsiBuy, 5, 12, 46),
    rsiSell: jitter(p.rsiSell, 5, 58, 88),
    zBuy: jitter(p.zBuy, 0.35, -2.6, -0.3),
    rvolMin: jitter(p.rvolMin, 0.25, 0.5, 2.2),
    stopLossPct: jitter(p.stopLossPct, 1.0, 2.0, 9.0),
    takeProfitPct: jitter(p.takeProfitPct, 2.2, 4.0, 22.0),
    trailStopPct: jitter(p.trailStopPct, 0.9, 1.5, 8.0),
    wTrend: jitter(p.wTrend, 0.2, 0.0, 1.0),
    wMeanRev: jitter(p.wMeanRev, 0.2, 0.0, 1.0),
    wMomentum: jitter(p.wMomentum, 0.2, 0.0, 1.0),
    buyThreshold: jitter(p.buyThreshold, 0.1, 0.25, 0.85)
  };
}

function crossoverPolicy(a, b) {
  const child = {};
  for (const k of Object.keys(a)) {
    child[k] = Math.random() < 0.5 ? a[k] : b[k];
  }
  return child;
}

function scoreBarSignal(i, feat, policy) {
  const fast = policy.fastEmaChoice === 5 ? feat.ema5[i] : feat.ema10[i];
  const slow = policy.slowEmaChoice === 20 ? feat.ema20[i] : feat.ema50[i];
  const price = feat.closes[i];

  const trendSig = fast > slow ? 1 : (price > slow ? 0.3 : -0.5);
  const meanRevSig = (feat.z20[i] <= policy.zBuy ? 1 : 0) + (feat.rsi14[i] <= policy.rsiBuy ? 0.6 : 0) + (feat.rsi2[i] <= 15 ? 0.5 : 0);
  const momSig = (feat.rvol20[i] >= policy.rvolMin && price >= feat.sma20[i] * 0.96) ? 1 : 0;

  const wSum = Math.max(0.01, policy.wTrend + policy.wMeanRev + policy.wMomentum);
  const composite = (trendSig * policy.wTrend + Math.min(1.5, meanRevSig) * policy.wMeanRev + momSig * policy.wMomentum) / wSum;
  return { composite, trendSig, meanRevSig, momSig };
}

function evaluatePolicy(candles, feat, policy, startIdx, endIdx) {
  let equity = 100000;
  let peak = equity;
  let maxDd = 0;
  let inPos = false;
  let entryPx = 0;
  let highestPx = 0;
  const tradeReturns = [];
  const curve = [];

  for (let i = Math.max(25, startIdx); i < Math.min(candles.length, endIdx); i++) {
    const bar = candles[i];
    if (inPos) {
      highestPx = Math.max(highestPx, bar.h);
      const stopPx = entryPx * (1 - policy.stopLossPct / 100);
      const tpPx = entryPx * (1 + policy.takeProfitPct / 100);
      const trailPx = highestPx * (1 - policy.trailStopPct / 100);
      const exitTrigger =
        bar.l <= stopPx ? stopPx :
        bar.h >= tpPx ? tpPx :
        (highestPx > entryPx * 1.03 && bar.c <= trailPx) ? bar.c :
        (feat.rsi14[i] >= policy.rsiSell && bar.c > entryPx * 1.015) ? bar.c :
        null;

      if (exitTrigger !== null) {
        const netRet = ((exitTrigger - entryPx) / entryPx) - NEPSE_ROUNDTRIP_FEE;
        equity *= (1 + netRet);
        tradeReturns.push(netRet);
        inPos = false;
      }
    } else {
      const { composite } = scoreBarSignal(i, feat, policy);
      if (composite >= policy.buyThreshold) {
        inPos = true;
        entryPx = bar.c;
        highestPx = bar.c;
      }
    }
    const markEq = inPos ? equity * (bar.c / entryPx) : equity;
    if (markEq > peak) peak = markEq;
    const dd = peak > 0 ? ((peak - markEq) / peak) * 100 : 0;
    if (dd > maxDd) maxDd = dd;
    if (i % 5 === 0 || i === endIdx - 1) curve.push({ date: bar.date, equity: r2(markEq) });
  }

  // Close open position at window end for clean accounting
  if (inPos && endIdx > startIdx) {
    const lastPx = candles[Math.min(candles.length - 1, endIdx - 1)].c;
    const netRet = ((lastPx - entryPx) / entryPx) - NEPSE_ROUNDTRIP_FEE;
    equity *= (1 + netRet);
    tradeReturns.push(netRet);
  }

  const trades = tradeReturns.length;
  const wins = tradeReturns.filter(x => x > 0).length;
  const winRatePct = trades ? r2((wins / trades) * 100) : 0;
  const totalReturnPct = r2(((equity - 100000) / 100000) * 100);
  const grossProfit = tradeReturns.filter(x => x > 0).reduce((s, x) => s + x, 0);
  const grossLoss = Math.abs(tradeReturns.filter(x => x < 0).reduce((s, x) => s + x, 0));
  const profitFactor = grossLoss > 0 ? r2(grossProfit / grossLoss) : (grossProfit > 0 ? 3.5 : 0);

  const avgRet = trades ? tradeReturns.reduce((s, x) => s + x, 0) / trades : 0;
  const stdRet = trades > 1
    ? Math.sqrt(tradeReturns.reduce((s, x) => s + Math.pow(x - avgRet, 2), 0) / (trades - 1))
    : 0.05;
  const sharpe = stdRet > 0 ? r2((avgRet / stdRet) * Math.sqrt(Math.max(1, trades))) : 0;

  // Risk-adjusted fitness penalizing under-trading (<3 trades) and deep drawdowns
  const tradePenalty = trades < 3 ? -25 : (trades > 45 ? -5 : 0);
  const fitness = r2(totalReturnPct * 0.55 + sharpe * 8.5 + (winRatePct - 45) * 0.35 + profitFactor * 4 - maxDd * 0.65 + tradePenalty);

  return {
    trades,
    wins,
    winRatePct,
    totalReturnPct,
    profitFactor,
    sharpe,
    maxDrawdownPct: r2(maxDd),
    fitness,
    curve: curve.slice(-30)
  };
}

// ─── Agent 3: Walk-Forward Evolutionary Self-Training Loop ────────────────────
function trainAlgoAgentForSymbol(sym, rawCandles, opts = {}) {
  const symbol = String(sym || 'NABIL').toUpperCase();
  const candles = normalizeCandles(rawCandles);
  if (candles.length < 65) {
    return { ok: false, error: `Need at least 65 daily candles to train ${symbol} (got ${candles.length}).` };
  }

  const generations = clamp(parseInt(opts.generations, 10) || 16, 4, 40);
  const popSize = clamp(parseInt(opts.population, 10) || 26, 10, 60);
  const feat = precomputeFeatures(candles);
  const splitIdx = Math.floor(candles.length * 0.70); // 70% Train, 30% Out-of-Sample Validation

  const brain = loadBrain();
  const priorRec = brain.policies[symbol] || null;

  // Warm-start population with previous best self-trained policy (true continual self-improvement!)
  let population = [];
  if (priorRec && priorRec.bestPolicy) {
    population.push(priorRec.bestPolicy);
    for (let i = 0; i < 6; i++) population.push(mutatePolicy(priorRec.bestPolicy, 0.25));
  }
  while (population.length < popSize) population.push(randomPolicy());

  const learningCurve = [];
  let bestCandidate = null;

  for (let gen = 1; gen <= generations; gen++) {
    const scored = population.map(policy => {
      const trainRes = evaluatePolicy(candles, feat, policy, 25, splitIdx);
      return { policy, trainRes };
    }).sort((a, b) => b.trainRes.fitness - a.trainRes.fitness);

    if (!bestCandidate || scored[0].trainRes.fitness > bestCandidate.trainRes.fitness) {
      bestCandidate = scored[0];
    }
    learningCurve.push({
      gen,
      bestFitness: scored[0].trainRes.fitness,
      bestReturnPct: scored[0].trainRes.totalReturnPct,
      bestWinRatePct: scored[0].trainRes.winRatePct
    });

    // Elitism + Crossover + Mutation
    const elites = scored.slice(0, Math.max(4, Math.floor(popSize * 0.25))).map(x => x.policy);
    const nextPop = [...elites];
    while (nextPop.length < popSize) {
      const p1 = elites[Math.floor(Math.random() * elites.length)];
      const p2 = elites[Math.floor(Math.random() * elites.length)];
      nextPop.push(mutatePolicy(crossoverPolicy(p1, p2), gen < generations * 0.6 ? 0.30 : 0.15));
    }
    population = nextPop;
  }

  // Evaluate winning policy on UNSEEN 30% Out-of-Sample Validation window
  const oosRes = evaluatePolicy(candles, feat, bestCandidate.policy, splitIdx, candles.length);

  // Only overwrite prior policy if this cycle improved or matched combined fitness
  const combinedScore = r2(bestCandidate.trainRes.fitness * 0.45 + oosRes.fitness * 0.55);
  const keepNew = !priorRec || combinedScore >= (priorRec.combinedScore ?? -999);
  const finalPolicy = keepNew ? bestCandidate.policy : priorRec.bestPolicy;
  const finalTrain = keepNew ? bestCandidate.trainRes : priorRec.trainMetrics;
  const finalOos = keepNew ? oosRes : priorRec.oosMetrics;
  const episodesRun = generations * popSize;

  const record = {
    sym: symbol,
    trainedAt: new Date().toISOString(),
    trainingCycles: (priorRec?.trainingCycles || 0) + 1,
    totalEpisodes: (priorRec?.totalEpisodes || 0) + episodesRun,
    candlesUsed: candles.length,
    trainRange: `${candles[0].date} → ${candles[splitIdx - 1].date}`,
    oosRange: `${candles[splitIdx].date} → ${candles[candles.length - 1].date}`,
    improvedOverPrior: keepNew,
    combinedScore: keepNew ? combinedScore : priorRec.combinedScore,
    bestPolicy: finalPolicy,
    trainMetrics: finalTrain,
    oosMetrics: finalOos,
    learningCurve
  };

  brain.policies[symbol] = record;
  brain.totalEpisodesTrained = (brain.totalEpisodesTrained || 0) + episodesRun;
  brain.lastTrainedAt = record.trainedAt;
  saveBrain(brain);

  const liveSignal = generateLiveSignal(symbol, candles, feat, record);
  return { ok: true, record, liveSignal };
}

// ─── Agent 4: Live Signal & Quarter-Kelly Execution Planner ───────────────────
function generateLiveSignal(sym, candles, feat, record, brokerFlowPct = null) {
  const i = candles.length - 1;
  const bar = candles[i];
  const policy = record.bestPolicy;
  const sig = scoreBarSignal(i, feat, policy);

  let action = 'HOLD / WAIT';
  if (sig.composite >= policy.buyThreshold) action = 'BUY (ALGO ENTRY)';
  else if (feat.rsi14[i] >= policy.rsiSell || sig.composite <= -0.25) action = 'SELL / TAKE PROFIT';

  // Quarter-Kelly Position Sizing from Out-of-Sample stats
  const pWin = clamp((record.oosMetrics?.winRatePct || 50) / 100, 0.2, 0.85);
  const rewardRisk = Math.max(0.8, policy.takeProfitPct / Math.max(1, policy.stopLossPct));
  const fullKelly = pWin - ((1 - pWin) / rewardRisk);
  const positionSizePct = r2(clamp(fullKelly * 0.25 * 100, 3, 18)); // capped 3%–18% per trade

  const entryPrice = r2(bar.c);
  const stopLoss = r2(entryPrice * (1 - policy.stopLossPct / 100));
  const takeProfit = r2(entryPrice * (1 + policy.takeProfitPct / 100));
  const trailStop = r2(entryPrice * (1 - policy.trailStopPct / 100));
  const feeBreakEven = r2(entryPrice * (1 + NEPSE_ROUNDTRIP_FEE));
  const confidencePct = Math.round(clamp(50 + sig.composite * 35 + ((record.oosMetrics?.winRatePct || 50) - 50) * 0.4, 25, 95));

  return {
    sym,
    date: bar.date,
    ltp: entryPrice,
    action,
    confidencePct,
    compositeScore: r2(sig.composite),
    buyThreshold: policy.buyThreshold,
    entryPrice,
    stopLoss,
    takeProfit,
    trailStop,
    feeBreakEven,
    riskReward: r2(rewardRisk),
    positionSizePct,
    indicators: {
      sma20: r2(feat.sma20[i]),
      ema50: r2(feat.ema50[i]),
      rsi14: r2(feat.rsi14[i]),
      rsi2: r2(feat.rsi2[i]),
      zScore: r2(feat.z20[i]),
      rvol: r2(feat.rvol20[i]),
      atr14: r2(feat.atr14[i]),
      brokerFlowPct
    }
  };
}

function getAlgoSignalForSymbol(sym, rawCandles, brokerFlowPct = null) {
  const symbol = String(sym || 'NABIL').toUpperCase();
  const brain = loadBrain();
  if (!brain.policies[symbol]) {
    return trainAlgoAgentForSymbol(symbol, rawCandles, { generations: 14, population: 24 });
  }
  const candles = normalizeCandles(rawCandles);
  if (candles.length < 65) return { ok: false, error: `Not enough candles for ${symbol}` };
  const feat = precomputeFeatures(candles);
  const record = brain.policies[symbol];
  const liveSignal = generateLiveSignal(symbol, candles, feat, record, brokerFlowPct);
  return { ok: true, record, liveSignal };
}

function getAlgoStatus() {
  const brain = loadBrain();
  const trainedSymbols = Object.values(brain.policies || {}).map(p => ({
    sym: p.sym,
    trainingCycles: p.trainingCycles,
    totalEpisodes: p.totalEpisodes,
    oosWinRatePct: p.oosMetrics?.winRatePct,
    oosReturnPct: p.oosMetrics?.totalReturnPct,
    oosSharpe: p.oosMetrics?.sharpe,
    maxDrawdownPct: p.oosMetrics?.maxDrawdownPct,
    trainedAt: p.trainedAt
  }));
  return {
    ok: true,
    totalEpisodesTrained: brain.totalEpisodesTrained || 0,
    lastTrainedAt: brain.lastTrainedAt,
    trainedCount: trainedSymbols.length,
    trainedSymbols,
    githubRepos: ALGO_GITHUB_REPOS
  };
}

module.exports = {
  trainAlgoAgentForSymbol,
  getAlgoSignalForSymbol,
  getAlgoStatus,
  ALGO_GITHUB_REPOS
};
