/**
 * Local floorsheet session sync (Express equivalent of functions/api/floorsheet/sync.js).
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { parseDelimited, normalizeDateString } = require('./floorsheet_ingest');

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const SYNC_DIR = path.join(UPLOADS_DIR, 'sync');

function ensureSyncDir() {
  if (!fs.existsSync(SYNC_DIR)) fs.mkdirSync(SYNC_DIR, { recursive: true });
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    return fallback;
  }
}

function writeJson(filePath, value) {
  ensureSyncDir();
  fs.writeFileSync(filePath, JSON.stringify(value), 'utf8');
}

function indexPath() {
  return path.join(SYNC_DIR, 'index.json');
}

function dayPath(date) {
  return path.join(SYNC_DIR, `day_${date}.json`);
}

function rawPath(date) {
  return path.join(SYNC_DIR, `raw_${date}.json`);
}

function loadIndex() {
  const idx = readJson(indexPath(), []);
  return Array.isArray(idx) ? idx.filter(Boolean) : [];
}

function saveIndex(dates) {
  writeJson(indexPath(), Array.from(new Set(dates.filter(Boolean))).sort());
}

function isDateKey(value) {
  if (!value) return false;
  const norm = normalizeDateString(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(norm);
}

function cleanNum(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (v == null) return 0;
  const n = parseFloat(String(v).replace(/,/g, '').trim());
  return isFinite(n) ? n : 0;
}

function discoverDatesFromUploads() {
  const dates = new Set(loadIndex());
  if (!fs.existsSync(UPLOADS_DIR)) return dates;
  for (const name of fs.readdirSync(UPLOADS_DIR)) {
    const match = name.match(/floorsheet[_\-]?(\d{4}-\d{2}-\d{2})\.(tsv|csv|txt|json)$/i);
    if (match) dates.add(match[1]);
  }
  if (fs.existsSync(SYNC_DIR)) {
    for (const name of fs.readdirSync(SYNC_DIR)) {
      const match = name.match(/^day_(\d{4}-\d{2}-\d{2})\.json$/);
      if (match) dates.add(match[1]);
    }
  }
  return dates;
}

function aggregateRecords(records, targetDate) {
  const stockMap = {};
  const trades = [];

  // Sort ascending by contractId so First Open (fo) and Last Traded Price (ltp) are in true chronological order
  const sorted = [...records].sort((a, b) =>
    String(a.contractId || '').localeCompare(String(b.contractId || ''), undefined, { numeric: true })
  );

  for (const r of sorted) {
    const sym = String(r.stockSymbol || r.sym || '').trim().toUpperCase();
    if (!sym) continue;

    const qty = cleanNum(r.contractQuantity || r.qty);
    const rate = cleanNum(r.contractRate || r.rate);
    if (qty <= 0 || rate <= 0) continue;

    const amt = cleanNum(r.contractAmount || r.amount) || +(qty * rate).toFixed(2);
    const buyerId = r.buyerMemberId != null ? String(r.buyerMemberId).replace(/\D/g, '').trim() : '';
    const sellerId = r.sellerMemberId != null ? String(r.sellerMemberId).replace(/\D/g, '').trim() : '';
    const bName = r.buyerBrokerName || ('Broker ' + buyerId);
    const sName = r.sellerBrokerName || ('Broker ' + sellerId);
    const secName = r.securityName || sym;

    trades.push({
      contractId: r.contractId || '',
      stockSymbol: sym,
      buyerMemberId: buyerId,
      sellerMemberId: sellerId,
      contractQuantity: qty,
      contractRate: rate,
      contractAmount: amt,
      businessDate: r.businessDate || targetDate,
      tradeBookId: r.tradeBookId || '',
      stockId: r.stockId || 0,
      buyerBrokerName: bName,
      sellerBrokerName: sName,
      tradeTime: r.tradeTime || '',
      securityName: secName
    });

    if (!stockMap[sym]) {
      stockMap[sym] = {
        sym,
        name: secName,
        ltp: rate,
        qty: 0,
        trades: 0,
        amt: 0,
        hi: rate,
        lo: rate,
        fo: rate,
        B: {},
        S: {}
      };
    }

    const s = stockMap[sym];
    s.qty += qty;
    s.trades += 1;
    s.amt += amt;
    s.ltp = rate;
    if (rate > s.hi) s.hi = rate;
    if (rate < s.lo) s.lo = rate;

    const bKey = bName + '|' + buyerId;
    if (!s.B[bKey]) s.B[bKey] = [0, 0];
    s.B[bKey][0] += qty;
    s.B[bKey][1] += amt;

    const sKey = sName + '|' + sellerId;
    if (!s.S[sKey]) s.S[sKey] = [0, 0];
    s.S[sKey][0] += qty;
    s.S[sKey][1] += amt;
  }

  const stocks = Object.values(stockMap).map(s => {
    s.vwap = s.qty > 0 ? (s.amt / s.qty) : s.ltp;
    return s;
  }).sort((a, b) => b.amt - a.amt);

  return { dayData: { rows: trades.length, stocks }, trades };
}

function hydrateFromUploadFile(targetDate) {
  if (!fs.existsSync(UPLOADS_DIR)) return null;
  const names = fs.readdirSync(UPLOADS_DIR).filter(n =>
    n.toLowerCase().includes(targetDate) && /\.(tsv|csv|txt)$/i.test(n)
  );
  if (!names.length) return null;
  names.sort();
  const filePath = path.join(UPLOADS_DIR, names[names.length - 1]);
  const content = fs.readFileSync(filePath, 'utf8');
  const records = parseDelimited(content);
  if (!records.length) return null;
  return aggregateRecords(records, targetDate);
}

function loadDay(targetDate, withRaw) {
  let dayData = readJson(dayPath(targetDate), null);
  let rawData = null;

  if (!dayData || !dayData.stocks || !dayData.stocks.length) {
    const hydrated = hydrateFromUploadFile(targetDate);
    if (hydrated) {
      dayData = hydrated.dayData;
      rawData = hydrated.trades;
      writeJson(dayPath(targetDate), dayData);
      writeJson(rawPath(targetDate), hydrated.trades.slice(0, 20000));
      const idx = loadIndex();
      if (!idx.includes(targetDate)) {
        idx.push(targetDate);
        saveIndex(idx);
      }
    }
  }

  if (withRaw) {
    rawData = rawData || readJson(rawPath(targetDate), []);
  }

  return { dayData, rawData: rawData || [] };
}

function getSyncPayload(query) {
  const rawReqDate = query.date;
  const requestedDate = rawReqDate ? normalizeDateString(rawReqDate) : null;
  const getRaw = query.raw === '1' || query.raw === 'true';
  const limit = Math.min(Math.max(parseInt(query.limit || '30', 10) || 30, 1), 60);

  if (requestedDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
      return { ok: false, error: 'Invalid date', status: 400 };
    }
    const { dayData, rawData } = loadDay(requestedDate, getRaw);
    return {
      ok: true,
      date: requestedDate,
      store: dayData ? { [requestedDate]: dayData } : {},
      raw: getRaw ? rawData : []
    };
  }

  const dates = Array.from(discoverDatesFromUploads()).sort((a, b) => a.localeCompare(b));
  const store = {};
  const recentDates = dates.slice(-limit);
  for (const d of recentDates) {
    const { dayData } = loadDay(d, false);
    if (dayData) store[d] = dayData;
  }

  return {
    ok: true,
    dates,
    store,
    latestDate: dates.length ? dates[dates.length - 1] : null
  };
}

function saveSyncPayload(body) {
  const { date, data, store, hist, sess, raw } = body || {};
  let updatedIndex = loadIndex();

  if (store && typeof store === 'object') {
    const newDates = Object.keys(store).filter(isDateKey);
    updatedIndex = Array.from(new Set([...updatedIndex, ...newDates])).sort();
    for (const [d, val] of Object.entries(store)) {
      if (!isDateKey(d)) continue;
      const existing = readJson(dayPath(d), null);
      const existingRich = existing && Array.isArray(existing.stocks) && existing.stocks[0] && existing.stocks[0].prevClose != null;
      const incomingRich = val && Array.isArray(val.stocks) && val.stocks[0] && val.stocks[0].prevClose != null;
      if (existingRich && !incomingRich && !body.force) continue;
      writeJson(dayPath(d), val);
    }
  } else if (date && data && isDateKey(date)) {
    if (!updatedIndex.includes(date)) updatedIndex.push(date);
    updatedIndex.sort();
    const existing = readJson(dayPath(date), null);
    const existingRich = existing && Array.isArray(existing.stocks) && existing.stocks[0] && existing.stocks[0].prevClose != null;
    const incomingRich = data && Array.isArray(data.stocks) && data.stocks[0] && data.stocks[0].prevClose != null;
    if (!(existingRich && !incomingRich && !body.force)) {
      writeJson(dayPath(date), data);
    }
  }

  const rawDate = (date && isDateKey(date)) ? date : (store && Object.keys(store).find(isDateKey));
  if (raw && rawDate) {
    writeJson(rawPath(rawDate), raw);
  }

  if (hist && typeof hist === 'object') {
    writeJson(path.join(SYNC_DIR, 'hist.json'), hist);
  }
  if (sess && typeof sess === 'object') {
    writeJson(path.join(SYNC_DIR, 'sess.json'), sess);
  }

  saveIndex(updatedIndex);
  return { ok: true, syncedCount: updatedIndex.length, dates: updatedIndex };
}

function deleteSyncPayload(params) {
  const { date, dates, all } = params || {};
  let updatedIndex = loadIndex();
  let deleted = [];

  if (all === true || all === '1' || all === 'true') {
    deleted = [...updatedIndex];
    for (const d of updatedIndex) {
      try { if (fs.existsSync(dayPath(d))) fs.unlinkSync(dayPath(d)); } catch(e){}
      try { if (fs.existsSync(rawPath(d))) fs.unlinkSync(rawPath(d)); } catch(e){}
    }
    try { if (fs.existsSync(path.join(SYNC_DIR, 'hist.json'))) fs.unlinkSync(path.join(SYNC_DIR, 'hist.json')); } catch(e){}
    try { if (fs.existsSync(path.join(SYNC_DIR, 'sess.json'))) fs.unlinkSync(path.join(SYNC_DIR, 'sess.json')); } catch(e){}
    saveIndex([]);
    return { ok: true, deleted, remainingDates: [], count: 0, message: "Cleared all floorsheet sync data." };
  }

  const targets = new Set();
  if (date) {
    const nd = normalizeDateString(date);
    if (nd) targets.add(nd);
  }
  if (Array.isArray(dates)) {
    dates.forEach(d => {
      const nd = normalizeDateString(d);
      if (nd) targets.add(nd);
    });
  }

  for (const d of targets) {
    try { if (fs.existsSync(dayPath(d))) fs.unlinkSync(dayPath(d)); } catch(e){}
    try { if (fs.existsSync(rawPath(d))) fs.unlinkSync(rawPath(d)); } catch(e){}
    deleted.push(d);
  }

  updatedIndex = updatedIndex.filter(d => !targets.has(d));
  saveIndex(updatedIndex);

  return { ok: true, deleted, remainingDates: updatedIndex, count: updatedIndex.length, message: `Deleted ${deleted.length} date(s) from sync storage.` };
}

module.exports = {
  aggregateRecords,
  getSyncPayload,
  saveSyncPayload,
  deleteSyncPayload,
  loadDay
};
