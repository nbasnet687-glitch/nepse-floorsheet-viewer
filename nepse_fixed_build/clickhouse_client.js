/**
 * ClickHouse Database Integration for NEPSE Floorsheet Analytics
 */

'use strict';

const { createClient } = require('@clickhouse/client');
const fs = require('fs');
const path = require('path');

function normalizeDateString(rawDate) {
  const s = String(rawDate || '').trim();
  const isoMatch = s.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const compactMatch = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (compactMatch) {
    return `${compactMatch[1]}-${compactMatch[2]}-${compactMatch[3]}`;
  }
  return new Date().toISOString().split('T')[0];
}

const CH_HOST = process.env.CLICKHOUSE_HOST || 'http://localhost:8123';
const CH_USER = process.env.CLICKHOUSE_USER || 'default';
const CH_PASSWORD = process.env.CLICKHOUSE_PASSWORD || '';
const CH_DATABASE = process.env.CLICKHOUSE_DATABASE || 'default';

let client = null;
let isConnected = false;

const LOCAL_STORE_PATH = path.join(__dirname, 'uploads', 'clickhouse_local_cache.json');
let localTradesStore = [];

function loadLocalTrades() {
  try {
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      const data = fs.readFileSync(LOCAL_STORE_PATH, 'utf8');
      localTradesStore = JSON.parse(data);
    }
  } catch (e) {
    localTradesStore = [];
  }
}

function saveLocalTrades() {
  try {
    const dir = path.dirname(LOCAL_STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(localTradesStore.slice(-100000)), 'utf8');
  } catch (e) {
    console.warn('[ClickHouse Cache] Failed to persist local cache:', e.message);
  }
}

loadLocalTrades();

function initClient() {
  try {
    client = createClient({
      url: CH_HOST,
      username: CH_USER,
      password: CH_PASSWORD,
      database: CH_DATABASE,
      request_timeout: 30000
    });
    return client;
  } catch (err) {
    return null;
  }
}

function formatDateTimeForCH(rawTime, businessDate) {
  const fallbackDate = normalizeDateString(businessDate);
  if (!rawTime) return `${fallbackDate} 12:00:00`;
  const clean = String(rawTime).replace('T', ' ').split('.')[0].trim();
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(clean)) return clean;
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(clean)) {
    const parts = clean.split(':');
    const hh = parts[0].padStart(2, '0');
    const mm = parts[1].padStart(2, '0');
    const ss = (parts[2] || '00').padStart(2, '0');
    return `${fallbackDate} ${hh}:${mm}:${ss}`;
  }
  return `${fallbackDate} 12:00:00`;
}

async function initDatabaseAndTables() {
  if (!client) initClient();
  if (!client) return false;

  try {
    await client.exec({
      query: `
        CREATE TABLE IF NOT EXISTS nepse_floorsheet_trades (
          contractId String,
          stockSymbol LowCardinality(String),
          buyerMemberId UInt16,
          sellerMemberId UInt16,
          contractQuantity UInt32,
          contractRate Float64,
          contractAmount Float64,
          businessDate Date,
          tradeBookId String,
          stockId UInt32,
          buyerBrokerName LowCardinality(String),
          sellerBrokerName LowCardinality(String),
          tradeTime DateTime,
          securityName String,
          uploadedAt DateTime DEFAULT now()
        ) ENGINE = ReplacingMergeTree(uploadedAt)
        PRIMARY KEY (stockSymbol, businessDate, contractId)
        ORDER BY (stockSymbol, businessDate, contractId)
        PARTITION BY toYYYYMM(businessDate);
      `
    });
    isConnected = true;
    return true;
  } catch (err) {
    isConnected = false;
    return false;
  }
}

async function insertTrades(records) {
  if (!records || !records.length) return { inserted: 0 };
  const existingIds = new Set(localTradesStore.map(t => t.contractId));
  let addedCount = 0;

  records.forEach(r => {
    if (!existingIds.has(r.contractId)) {
      localTradesStore.push(r);
      existingIds.add(r.contractId);
      addedCount++;
    }
  });
  saveLocalTrades();

  if (client && isConnected) {
    try {
      const rows = records.map(r => {
        const bDate = normalizeDateString(r.businessDate || r.date);
        const qty = Number(r.contractQuantity || r.qty || 0);
        const rate = Number(r.contractRate || r.rate || r.ltp || 0);
        const bId = parseInt(String(r.buyerMemberId || r.buyerBroker || 0).replace(/\D/g, ''), 10) || 0;
        const sId = parseInt(String(r.sellerMemberId || r.sellerBroker || 0).replace(/\D/g, ''), 10) || 0;
        return {
          contractId: String(r.contractId || ''),
          stockSymbol: String(r.stockSymbol || r.sym || '').toUpperCase().trim(),
          buyerMemberId: bId,
          sellerMemberId: sId,
          contractQuantity: qty,
          contractRate: rate,
          contractAmount: Number(r.contractAmount || r.amount || (qty * rate) || 0),
          businessDate: bDate,
          tradeBookId: String(r.tradeBookId || ''),
          stockId: Number(r.stockId || 0),
          buyerBrokerName: String(r.buyerBrokerName || `Broker ${bId}`),
          sellerBrokerName: String(r.sellerBrokerName || `Broker ${sId}`),
          tradeTime: formatDateTimeForCH(r.tradeTime, bDate),
          securityName: String(r.securityName || r.name || r.stockSymbol || '')
        };
      });

      await client.insert({
        table: 'nepse_floorsheet_trades',
        values: rows,
        format: 'JSONEachRow'
      });
      return { inserted: rows.length, cloud: true };
    } catch (err) {
      console.warn('[ClickHouse] Direct insert fallback to local cache:', err.message);
    }
  }

  return { inserted: addedCount, cloud: false, localCount: localTradesStore.length };
}

async function getCandles(symbol, interval = '1D') {
  const sym = (symbol || '').toUpperCase().trim();

  if (client && isConnected && (interval === '1D' || interval === 'D')) {
    try {
      const resultSet = await client.query({
        query: `
          SELECT
            toString(toDate(businessDate)) as date,
            argMin(contractRate, tradeTime) as open,
            max(contractRate) as high,
            min(contractRate) as low,
            argMax(contractRate, tradeTime) as close,
            sum(contractQuantity) as volume,
            sum(contractAmount) as turnover,
            count() as tradesCount
          FROM nepse_floorsheet_trades
          WHERE stockSymbol = {sym:String}
          GROUP BY date
          ORDER BY date ASC
        `,
        query_params: { sym },
        format: 'JSONEachRow'
      });

      const rows = await resultSet.json();
      if (rows && rows.length > 0) {
        return rows.map(r => ({
          time: r.date,
          open: Number(r.open) || 0,
          high: Number(r.high) || 0,
          low: Number(r.low) || 0,
          close: Number(r.close) || 0,
          volume: Number(r.volume) || 0,
          turnover: Number(r.turnover) || 0,
          trades: Number(r.tradesCount) || 0
        }));
      }
    } catch (e) {
      console.warn('[ClickHouse] Error running candle query:', e.message);
    }
  }

  const tradesForStock = localTradesStore.filter(t => (t.stockSymbol || t.sym || '').toUpperCase() === sym);
  if (!tradesForStock.length) return [];

  const dayGroups = {};
  tradesForStock.forEach(t => {
    const d = normalizeDateString(t.businessDate || t.date || '2026-10-26');
    if (!dayGroups[d]) dayGroups[d] = [];
    dayGroups[d].push(t);
  });

  const candles = [];
  const sortedDates = Object.keys(dayGroups).sort();

  sortedDates.forEach(dateStr => {
    const dayTrades = dayGroups[dateStr];
    dayTrades.sort((a, b) => String(a.contractId || a.tradeTime || '').localeCompare(String(b.contractId || b.tradeTime || ''), undefined, { numeric: true }));

    let open = 0, close = 0, volume = 0, turnover = 0, validCount = 0;
    let high = null, low = null;

    for (const t of dayTrades) {
      const rate = Number(t.contractRate || t.rate || 0);
      if (rate <= 0) continue;
      const qty = Number(t.contractQuantity || t.qty || 0);
      const amt = Number(t.contractAmount || t.amount || (qty * rate));
      if (validCount === 0) {
        open = rate;
        high = rate;
        low = rate;
      }
      close = rate;
      if (rate > high) high = rate;
      if (rate < low) low = rate;
      volume += qty;
      turnover += amt;
      validCount++;
    }

    if (validCount > 0 && high !== null && low !== null) {
      candles.push({
        time: dateStr,
        open,
        high,
        low,
        close,
        volume,
        turnover,
        trades: validCount
      });
    }
  });

  return candles;
}

async function getAvailableDates() {
  if (client && isConnected) {
    try {
      const resultSet = await client.query({
        query: `SELECT DISTINCT toString(businessDate) as date FROM nepse_floorsheet_trades ORDER BY date DESC`,
        format: 'JSONEachRow'
      });
      const rows = await resultSet.json();
      return rows.map(r => r.date);
    } catch (e) {}
  }
  const dates = [...new Set(localTradesStore.map(t => t.businessDate || t.date))].filter(Boolean);
  return dates.sort().reverse();
}

initDatabaseAndTables();

module.exports = {
  client,
  initDatabaseAndTables,
  insertTrades,
  getCandles,
  getAvailableDates,
  getLocalTrades: () => localTradesStore
};
