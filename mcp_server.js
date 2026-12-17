/**
 * NEPSE Floorsheet Viewer — Model Context Protocol (MCP) Server
 * ============================================================
 * Supports BOTH:
 *   1. Standard stdio JSON-RPC 2.0 MCP Server: `node mcp_server.js`
 *   2. In-process HTTP JSON-RPC 2.0 bridge via Express (`/api/mcp`)
 *
 * Exposes live NEPSE tools for Chat Copilot, Stock Scanner, OpenClaw, and Antigravity.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const MCP_PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = {
  name: 'nepse-floorsheet-mcp',
  version: '1.0.0'
};

const MCP_TOOLS = [
  {
    name: 'nepse_market_summary',
    description: 'Get live NEPSE market index, turnover, advances/declines breadth, and latest local floorsheet session date.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    }
  },
  {
    name: 'nepse_stock_floorsheet',
    description: 'Get latest floorsheet price, Yesterday Price, OHLC, VWAP, volume, turnover, and Top-5 buyer/seller broker accumulation for a NEPSE stock symbol.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'NEPSE stock ticker symbol (e.g. NABIL, RSML, HDL, CIT)' },
        date: { type: 'string', description: 'Optional YYYY-MM-DD session date (defaults to latest available)' }
      },
      required: ['symbol']
    }
  },
  {
    name: 'nepse_scan_stocks',
    description: 'Scan NEPSE stocks across active floorsheet sessions using Quantitative Momentum, Jim Simons Z-Score Mean Reversion, and Top-Broker Flow.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['all', 'buy', 'sell', 'simons', 'whale'], description: 'Scanner mode' },
        minTurnover: { type: 'number', description: 'Minimum turnover in NPR (default 10000000)' },
        limit: { type: 'number', description: 'Number of top stocks to return (default 8)' }
      }
    }
  },
  {
    name: 'nepse_search_news',
    description: 'Search live financial news headlines and sentiment (Google News, ShareSansar, Bing News) for a NEPSE stock.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'NEPSE stock ticker symbol' },
        companyName: { type: 'string', description: 'Optional company name' }
      },
      required: ['symbol']
    }
  },
  {
    name: 'nepse_fundamental_audit',
    description: 'Run live fundamental valuation (MeroLagani EPS, P/E, BVPS, P/B, ROE, Dividend, Graham Number, Buffett Intrinsic Value, Antigravity Score) for a stock.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'NEPSE stock ticker symbol' }
      },
      required: ['symbol']
    }
  },
  {
    name: 'nepse_chart_candles',
    description: 'Get recent daily OHLCV candlestick bars for a NEPSE stock.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'NEPSE stock ticker symbol' },
        limit: { type: 'number', description: 'Number of recent daily bars (default 20)' }
      },
      required: ['symbol']
    }
  },
  {
    name: 'nepse_candle_volume_forecast',
    description: 'Study every recent candlestick and its volume (VSA effort vs result, wicks, OBV, ATR, support/resistance) to forecast future direction and give exact Buy or Sell price with reasoning.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'NEPSE stock ticker symbol' }
      },
      required: ['symbol']
    }
  }
];

function listMcpTools() {
  return MCP_TOOLS;
}

function getSyncedDates(uploadsDir) {
  try {
    const idxFile = path.join(uploadsDir, 'sync', 'index.json');
    if (fs.existsSync(idxFile)) {
      const arr = JSON.parse(fs.readFileSync(idxFile, 'utf8'));
      if (Array.isArray(arr)) return arr.sort();
    }
  } catch (e) {}
  return [];
}

function loadDayJson(uploadsDir, dateStr) {
  try {
    const fp = path.join(uploadsDir, 'sync', `day_${dateStr}.json`);
    if (fs.existsSync(fp)) return JSON.parse(fs.readFileSync(fp, 'utf8'));
  } catch (e) {}
  return null;
}

function computeBrokerNetFlow(st) {
  const sumTop = (obj) => Object.entries(obj || {})
    .map(([k, v]) => ({
      broker: k.split('|')[0],
      id: k.split('|')[1] || '',
      qty: Array.isArray(v) ? Number(v[0]) : Number(v) || 0,
      amt: Array.isArray(v) ? Number(v[1]) : 0
    }))
    .sort((a, b) => b.amt - a.amt || b.qty - a.qty);

  const buyers = sumTop(st.B);
  const sellers = sumTop(st.S);
  const bTop3Amt = buyers.slice(0, 3).reduce((acc, x) => acc + x.amt, 0);
  const sTop3Amt = sellers.slice(0, 3).reduce((acc, x) => acc + x.amt, 0);
  const netFlowPct = st.amt > 0 ? +(((bTop3Amt - sTop3Amt) / st.amt) * 100).toFixed(1) : 0;
  return {
    topBuyers: buyers.slice(0, 5),
    topSellers: sellers.slice(0, 5),
    top3NetFlowPct: netFlowPct
  };
}

function runQuantitativeScannerLocal(uploadsDir, args = {}) {
  const mode = (args.mode || 'all').toLowerCase();
  const minTurnover = Number(args.minTurnover) || 10000000;
  const limit = Math.min(Math.max(parseInt(args.limit || '8', 10) || 8, 1), 25);

  const dates = getSyncedDates(uploadsDir);
  if (!dates.length) return { ok: false, error: 'No synced floorsheet sessions found' };
  const latestDate = dates[dates.length - 1];
  const latestDay = loadDayJson(uploadsDir, latestDate);
  if (!latestDay || !Array.isArray(latestDay.stocks)) {
    return { ok: false, error: `No stocks data for ${latestDate}` };
  }

  // Build 20-session price/flow history map
  const historyMap = {};
  for (const d of dates.slice(-22)) {
    const dd = loadDayJson(uploadsDir, d);
    if (!dd || !Array.isArray(dd.stocks)) continue;
    for (const s of dd.stocks) {
      if (!s.sym || !s.ltp) continue;
      if (!historyMap[s.sym]) historyMap[s.sym] = [];
      historyMap[s.sym].push({
        date: d,
        close: Number(s.ltp),
        qty: Number(s.qty || 0),
        amt: Number(s.amt || 0)
      });
    }
  }

  const scored = [];
  for (const st of latestDay.stocks) {
    if (!st.sym || !st.ltp || (st.amt || 0) < minTurnover) continue;
    const hist = historyMap[st.sym] || [];
    const prices = hist.map(h => h.close);
    const n = prices.length;
    const cur = Number(st.ltp);
    const mean = n ? prices.reduce((a, b) => a + b, 0) / n : cur;
    const sd = n >= 3 ? Math.sqrt(prices.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n) || 1 : (cur * 0.02);
    const zScore = +((cur - mean) / sd).toFixed(2);
    const flow = computeBrokerNetFlow(st);

    const prevVols = hist.slice(0, -1).map(h => h.qty).filter(v => v > 0);
    const avgVol = prevVols.length ? prevVols.reduce((a, b) => a + b, 0) / prevVols.length : (st.qty || 1);
    const rvol = +(avgVol > 0 ? (st.qty / avgVol) : 1).toFixed(2);

    const pct = Number(st.pct || 0);
    const buyScore = (-zScore * 20) + (flow.top3NetFlowPct * 0.9) + (Math.min(rvol - 1, 3) * 8) + (pct > 0 && flow.top3NetFlowPct > 8 ? 10 : 0);
    const sellScore = (zScore * 20) + (-flow.top3NetFlowPct * 0.9) + (pct < -2 && flow.top3NetFlowPct < -10 ? 10 : 0);

    let signal = 'HOLD / WATCH';
    if (flow.top3NetFlowPct >= 12 && (zScore <= 0.3 || rvol >= 1.25)) signal = 'BUY (WHALE ACCUMULATION)';
    else if (zScore <= -1.25) signal = 'BUY (SIMONS OVERSOLD)';
    else if (zScore >= 1.35 || (flow.top3NetFlowPct <= -14 && pct < 0)) signal = 'SELL / TAKE PROFIT';

    scored.push({
      sym: st.sym,
      name: st.name || st.sym,
      ltp: cur,
      prevClose: st.prevClose || st.fo || cur,
      pct: +pct.toFixed(2),
      turnoverCr: +(st.amt / 1e7).toFixed(2),
      qty: st.qty,
      vwap: st.vwap,
      rvol,
      zScore,
      meanPrice: +mean.toFixed(2),
      top3BrokerNetFlowPct: flow.top3NetFlowPct,
      topBuyerBroker: flow.topBuyers[0] ? `${flow.topBuyers[0].broker} (${flow.topBuyers[0].id})` : 'N/A',
      signal,
      buyScore: +buyScore.toFixed(1),
      sellScore: +sellScore.toFixed(1)
    });
  }

  let filtered = scored;
  if (mode === 'buy' || mode === 'simons') {
    filtered = [...scored].sort((a, b) => b.buyScore - a.buyScore);
  } else if (mode === 'sell') {
    filtered = [...scored].sort((a, b) => b.sellScore - a.sellScore);
  } else if (mode === 'whale') {
    filtered = [...scored].sort((a, b) => b.top3BrokerNetFlowPct - a.top3BrokerNetFlowPct);
  } else {
    filtered = [...scored].sort((a, b) => Math.max(b.buyScore, b.sellScore) - Math.max(a.buyScore, a.sellScore));
  }

  return {
    ok: true,
    sessionDate: latestDate,
    mode,
    totalEvaluated: scored.length,
    topBuy: [...scored].sort((a, b) => b.buyScore - a.buyScore).slice(0, limit),
    topSell: [...scored].sort((a, b) => b.sellScore - a.sellScore).slice(0, Math.min(5, limit)),
    results: filtered.slice(0, limit)
  };
}

async function fetchWithTimeout(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(tid);
  }
}

async function callMcpTool(name, args = {}, deps = {}) {
  const uploadsDir = deps.uploadsDir || path.join(__dirname, 'uploads');
  const port = deps.port || 3000;

  if (name === 'nepse_market_summary') {
    const dates = getSyncedDates(uploadsDir);
    const latestDate = dates.length ? dates[dates.length - 1] : null;
    const day = latestDate ? loadDayJson(uploadsDir, latestDate) : null;
    let totalAmt = 0, adv = 0, dec = 0, unch = 0;
    if (day && Array.isArray(day.stocks)) {
      day.stocks.forEach(s => {
        totalAmt += Number(s.amt || 0);
        if ((s.pct || 0) > 0.01) adv++;
        else if ((s.pct || 0) < -0.01) dec++;
        else unch++;
      });
    }
    let liveSummary = null;
    try {
      const r = await fetchWithTimeout(`http://127.0.0.1:${port}/api/live/summary`, 5000);
      if (r.ok) liveSummary = await r.json();
    } catch (e) {}
    return {
      latestSessionDate: latestDate,
      totalSessionsAvailable: dates.length,
      sessionStats: day ? { totalStocks: day.stocks.length, totalTurnoverCr: +(totalAmt / 1e7).toFixed(2), advances: adv, declines: dec, unchanged: unch } : null,
      liveIndices: liveSummary
    };
  }

  if (name === 'nepse_stock_floorsheet') {
    const sym = String(args.symbol || 'NABIL').trim().toUpperCase();
    const dates = getSyncedDates(uploadsDir);
    const targetDate = args.date || (dates.length ? dates[dates.length - 1] : null);
    if (!targetDate) return { ok: false, error: 'No synced floorsheet dates available' };
    const day = loadDayJson(uploadsDir, targetDate);
    const st = day?.stocks?.find(x => (x.sym || '').toUpperCase() === sym);
    if (!st) return { ok: false, error: `Symbol ${sym} not found in session ${targetDate}` };
    return {
      ok: true,
      date: targetDate,
      sym: st.sym,
      name: st.name,
      prevClose: st.prevClose || st.fo,
      open: st.fo || st.open,
      high: st.hi,
      low: st.lo,
      ltp: st.ltp,
      pct: st.pct,
      vwap: st.vwap,
      qty: st.qty,
      turnoverCr: +(st.amt / 1e7).toFixed(2),
      trades: st.trades,
      ...computeBrokerNetFlow(st)
    };
  }

  if (name === 'nepse_scan_stocks') {
    return runQuantitativeScannerLocal(uploadsDir, args);
  }

  if (name === 'nepse_search_news') {
    const sym = String(args.symbol || 'NABIL').trim().toUpperCase();
    if (typeof deps.searchAllStockNews === 'function') {
      return await deps.searchAllStockNews(sym, args.companyName || '');
    }
    const r = await fetchWithTimeout(`http://127.0.0.1:${port}/api/agent/news?sym=${encodeURIComponent(sym)}&ai=0`, 8000);
    return await r.json();
  }

  if (name === 'nepse_fundamental_audit') {
    const sym = String(args.symbol || 'NABIL').trim().toUpperCase();
    if (typeof deps.scrapeMeroLaganiFundamentals === 'function' && typeof deps.buildAntigravityFundamentalAudit === 'function') {
      const fund = await deps.scrapeMeroLaganiFundamentals(sym);
      const news = typeof deps.searchAllStockNews === 'function' ? await deps.searchAllStockNews(sym) : null;
      const audit = deps.buildAntigravityFundamentalAudit(fund, null, news?.sentimentSummary);
      return { ok: true, sym, fundamentals: fund, antigravityAudit: audit };
    }
    const r = await fetchWithTimeout(`http://127.0.0.1:${port}/api/agent/fundamental?sym=${encodeURIComponent(sym)}&ai=0`, 9000);
    return await r.json();
  }

  if (name === 'nepse_chart_candles') {
    const sym = String(args.symbol || 'NABIL').trim().toUpperCase();
    const limit = Math.min(Math.max(parseInt(args.limit || '20', 10) || 20, 1), 120);
    const dates = getSyncedDates(uploadsDir).slice(-limit);
    const bars = [];
    for (const d of dates) {
      const dd = loadDayJson(uploadsDir, d);
      const st = dd?.stocks?.find(x => (x.sym || '').toUpperCase() === sym);
      if (st) {
        bars.push({ date: d, open: st.fo || st.open || st.ltp, high: st.hi, low: st.lo, close: st.ltp, volume: st.qty });
      }
    }
    return { ok: true, sym, count: bars.length, candles: bars };
  }

  if (name === 'nepse_candle_volume_forecast') {
    const sym = String(args.symbol || 'NABIL').trim().toUpperCase();
    if (typeof deps.computeCandleVolumeForecastForSymbol === 'function') {
      return await deps.computeCandleVolumeForecastForSymbol(sym);
    }
    const r = await fetchWithTimeout(`http://127.0.0.1:${port}/api/agent/candle-forecast?sym=${encodeURIComponent(sym)}&ai=0`, 9000);
    return await r.json();
  }

  throw new Error(`Unknown MCP tool: ${name}`);
}

async function handleMcpJsonRpc(body, deps = {}) {
  const { jsonrpc = '2.0', id = null, method, params = {} } = body || {};
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      }
    };
  }
  if (method === 'notifications/initialized') {
    return { jsonrpc: '2.0', id, result: {} };
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
  }
  if (method === 'tools/call') {
    try {
      const toolResult = await callMcpTool(params.name, params.arguments || {}, deps);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(toolResult) }],
          structuredContent: toolResult,
          isError: false
        }
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: err.message }],
          isError: true
        }
      };
    }
  }
  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` }
  };
}

// Standalone stdio MCP runner (`node mcp_server.js`)
if (require.main === module) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed);
      const resp = await handleMcpJsonRpc(msg, { uploadsDir: path.join(__dirname, 'uploads') });
      if (msg.id !== undefined && msg.id !== null) {
        process.stdout.write(JSON.stringify(resp) + '\n');
      }
    } catch (e) {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: e.message } }) + '\n');
    }
  });
}

module.exports = {
  MCP_TOOLS,
  listMcpTools,
  callMcpTool,
  handleMcpJsonRpc
};
