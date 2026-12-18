'use strict';

/**
 * Live NEPSE Market Data Extractor
 * ---------------------------------
 * Extracts real-time NEPSE market quotes (all ~359 active scrips) via public
 * NEPSE mirror APIs (NepaliPaisa Live API primary + Chukul v2 Live Market failover).
 * Zero external dependencies. Includes 15-second smart cache & CSV/TSV/JSON export.
 */

const CACHE_TTL_MS = 15000;
let liveCache = { fetchedAt: 0, payload: null };

function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

async function fetchFromNepaliPaisa(timeoutMs = 10000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch('https://www.nepalipaisa.com/api/GetStockLive?stockSymbol=', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: ctrl.signal
    });
    if (!r.ok) throw new Error(`NepaliPaisa HTTP ${r.status}`);
    const j = await r.json();
    const raw = j?.result?.stocks;
    if (!Array.isArray(raw) || !raw.length) throw new Error('Empty NepaliPaisa live stock list');

    let asOfDate = '';
    let tradeDate = '';
    const stocks = raw.map(x => {
      if (!asOfDate && x.asOfDateString) asOfDate = x.asOfDateString;
      if (!tradeDate && x.tradeDate) tradeDate = x.tradeDate;
      return {
        sym: String(x.stockSymbol || '').toUpperCase().trim(),
        name: String(x.companyName || x.stockSymbol || '').trim(),
        ltp: r2(x.closingPrice),
        open: r2(x.openingPrice),
        high: r2(x.maxPrice),
        low: r2(x.minPrice),
        prevClose: r2(x.previousClosing),
        change: r2(x.differenceRs),
        pct: r2(x.percentChange),
        volume: Number(x.volume || 0),
        ltv: Number(x.ltv || 0),
        turnover: r2(x.amount || (Number(x.closingPrice || 0) * Number(x.volume || 0))),
        turnoverCr: r2(Number(x.amount || 0) / 1e7)
      };
    }).filter(s => s.sym && s.ltp > 0);

    return { source: 'NepaliPaisa Live NEPSE Feed', asOfDate, tradeDate, stocks };
  } finally {
    clearTimeout(tid);
  }
}

async function fetchFromChukul(timeoutMs = 10000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch('https://chukul.com/api/data/v2/live-market/', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: ctrl.signal
    });
    if (!r.ok) throw new Error(`Chukul HTTP ${r.status}`);
    const raw = await r.json();
    if (!Array.isArray(raw) || !raw.length) throw new Error('Empty Chukul live list');

    const ts = raw[0]?.timestamp ? new Date(raw[0].timestamp * 1000).toISOString() : new Date().toISOString();
    const stocks = raw.map(x => {
      const ltp = r2(x.ltp);
      const vol = Number(x.volume || 0);
      const amt = r2(ltp * vol);
      return {
        sym: String(x.symbol || '').toUpperCase().trim(),
        name: String(x.symbol || '').toUpperCase().trim(),
        ltp,
        open: r2(x.open),
        high: r2(x.high),
        low: r2(x.low),
        prevClose: r2(ltp - Number(x.point_change || 0)),
        change: r2(x.point_change),
        pct: r2(x.percentage_change),
        volume: vol,
        ltv: Number(x.ltv || 0),
        turnover: amt,
        turnoverCr: r2(amt / 1e7)
      };
    }).filter(s => s.sym && s.ltp > 0);

    return { source: 'Chukul Live NEPSE Feed', asOfDate: ts, tradeDate: ts.slice(0, 10), stocks };
  } finally {
    clearTimeout(tid);
  }
}

function summarizeLiveMarket(feed) {
  const stocks = feed.stocks || [];
  let adv = 0, dec = 0, unch = 0, totalTurnover = 0, totalVolume = 0;
  for (const s of stocks) {
    if (s.pct > 0.01) adv++;
    else if (s.pct < -0.01) dec++;
    else unch++;
    totalTurnover += Number(s.turnover || 0);
    totalVolume += Number(s.volume || 0);
  }
  const total = Math.max(1, stocks.length);
  const breadthPct = r2((adv / total) * 100);
  const topGainers = [...stocks].sort((a, b) => b.pct - a.pct).slice(0, 10);
  const topLosers = [...stocks].sort((a, b) => a.pct - b.pct).slice(0, 10);
  const topTurnover = [...stocks].sort((a, b) => b.turnover - a.turnover).slice(0, 10);

  return {
    ok: true,
    source: feed.source,
    asOfDate: feed.asOfDate || new Date().toISOString(),
    tradeDate: feed.tradeDate || new Date().toISOString().slice(0, 10),
    fetchedAt: new Date().toISOString(),
    summary: {
      totalStocks: stocks.length,
      advances: adv,
      declines: dec,
      unchanged: unch,
      breadthPct,
      totalTurnoverCr: r2(totalTurnover / 1e7),
      totalVolume
    },
    topGainers,
    topLosers,
    topTurnover,
    stocks
  };
}

async function getLiveNepseMarket(force = false) {
  const now = Date.now();
  if (!force && liveCache.payload && (now - liveCache.fetchedAt) < CACHE_TTL_MS) {
    return Object.assign({}, liveCache.payload, { cached: true });
  }
  let feed = null;
  try {
    feed = await fetchFromNepaliPaisa();
  } catch (e1) {
    feed = await fetchFromChukul();
  }
  const payload = summarizeLiveMarket(feed);
  liveCache = { fetchedAt: Date.now(), payload };
  return Object.assign({}, payload, { cached: false });
}

function toDelimitedTable(stocks, sep = ',') {
  const headers = ['symbol', 'companyName', 'ltp', 'open', 'high', 'low', 'prevClose', 'change', 'pct', 'volume', 'ltv', 'turnover', 'turnoverCr'];
  const esc = (v) => {
    const s = String(v == null ? '' : v);
    if (sep === ',' && (s.includes(',') || s.includes('"') || s.includes('\n'))) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s.replace(/\t|\r|\n/g, ' ');
  };
  const lines = [headers.join(sep)];
  for (const s of stocks) {
    lines.push([s.sym, s.name, s.ltp, s.open, s.high, s.low, s.prevClose, s.change, s.pct, s.volume, s.ltv, s.turnover, s.turnoverCr].map(esc).join(sep));
  }
  return lines.join('\n');
}

module.exports = { getLiveNepseMarket, toDelimitedTable };
