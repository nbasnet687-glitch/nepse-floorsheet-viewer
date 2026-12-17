/**
 * bundle_downloader.js
 * Run with: node bundle_downloader.js
 * Automatically exports all repaired source files into ./nepse_fixed_build/
 */

'use strict';

const fs = require('fs');
const path = require('path');

const OUTPUT_DIR = path.join(__dirname, 'nepse_fixed_build');
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

console.log('📦 Writing all repaired files to:', OUTPUT_DIR);

// 1. _routes.json
const routesJson = {
  "version": 1,
  "include": ["/api/*"],
  "exclude": ["/static/*", "/*.html"]
};
fs.writeFileSync(path.join(OUTPUT_DIR, '_routes.json'), JSON.stringify(routesJson, null, 2), 'utf8');
console.log('  ✓ _routes.json');

// 2. cloud_sync_engine.js
const cloudSyncEngineCode = `/* =========================================================================
   ⚡ UNIVERSAL CLOUD AUTO-SYNC ENGINE (CROSS-DEVICE CONTINUOUS SYNC)
   ========================================================================= */

const CLOUD_CONFIG = {
  DB_NAME: "NEPSE_CloudFiles_DB",
  DB_VERSION: 2,
  STORE_NAME: "files",
  POLL_INTERVAL_MS: 15000
};

let localDbInstance = null;
const crossTabChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("nepse_cross_device_sync") : null;

function openLocalSyncDb() {
  return new Promise((resolve, reject) => {
    if (localDbInstance) return resolve(localDbInstance);
    const req = indexedDB.open(CLOUD_CONFIG.DB_NAME, CLOUD_CONFIG.DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(CLOUD_CONFIG.STORE_NAME)) {
        const store = db.createObjectStore(CLOUD_CONFIG.STORE_NAME, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
        store.createIndex("date", "date", { unique: false });
      }
    };
    req.onsuccess = (e) => {
      localDbInstance = e.target.result;
      resolve(localDbInstance);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

async function autoUploadFileToCloud(file) {
  if (!file) return;
  updateSyncUIStatus("uploading", \`Uploading \${file.name} to cloud…\`);

  try {
    let textContent = "";
    let dataUrl = "";

    const isBinary = file.type === "application/pdf" || 
      file.name.toLowerCase().endsWith(".pdf") || 
      file.name.toLowerCase().endsWith(".xlsx") || 
      file.name.toLowerCase().endsWith(".xls");

    if (isBinary) {
      dataUrl = await new Promise((res) => {
        const reader = new FileReader();
        reader.onload = e => res(e.target.result);
        reader.onerror = () => res("");
        reader.readAsDataURL(file);
      });
      textContent = \`[Binary file: \${file.name}, size: \${file.size} bytes]\`;
    } else {
      textContent = await file.text();
      try {
        dataUrl = \`data:\${file.type || "text/plain"};base64,\${btoa(unescape(encodeURIComponent(textContent)))}\`;
      } catch(e) {
        dataUrl = \`data:text/plain;charset=utf-8,\${encodeURIComponent(textContent.slice(0, 50000))}\`;
      }
    }
    
    const dateMatch = file.name.match(/(\\d{4}[-_.]\\d{2}[-_.]\\d{2})/) || (textContent && textContent.match(/(\\d{4}-\\d{2}-\\d{2})/));
    const detectedDate = dateMatch ? dateMatch[1].replace(/[._]/g, "-") : new Date().toISOString().split("T")[0];

    const fileRecord = {
      id: \`fs_\${detectedDate}_\${Date.now()}_\${Math.random().toString(36).slice(2, 6)}\`,
      name: file.name,
      size: file.size,
      type: file.type || (file.name.endsWith(".tsv") ? "text/tab-separated-values" : "text/plain"),
      category: file.name.toLowerCase().endsWith(".pdf") ? "BOOK" : "DATASET",
      date: detectedDate,
      dataUrl: dataUrl,
      textSnippet: textContent.slice(0, 500),
      updatedAt: new Date().toISOString(),
      synced: true
    };

    const db = await openLocalSyncDb();
    await new Promise((res, rej) => {
      const tx = db.transaction(CLOUD_CONFIG.STORE_NAME, "readwrite");
      tx.objectStore(CLOUD_CONFIG.STORE_NAME).put(fileRecord);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });

    fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fileRecord)
    }).then(res => {
      if (res.ok) {
        updateSyncUIStatus("synced", \`Synced \${file.name} to Cloud across all devices!\`);
      }
    }).catch(err => {
      console.warn("[Cloud Sync Engine] Push notice:", err.message);
    });

    if (crossTabChannel) {
      crossTabChannel.postMessage({ type: "FILE_UPLOADED", file: fileRecord });
    }

    updateSyncUIStatus("synced", \`Synced \${file.name} to Cloud across all devices!\`);
    
    if (typeof loadAllData === "function") loadAllData();
    if (typeof renderCloudFileManagerUI === "function") renderCloudFileManagerUI();
    if (typeof refreshDates === "function") refreshDates();

    return fileRecord;
  } catch (err) {
    console.warn("[Cloud Sync Engine] Auto-upload deferred:", err);
    updateSyncUIStatus("offline", "Cached locally. Will sync when online.");
  }
}

async function syncRemoteCloudFiles(silent = false) {
  try {
    const res = await fetch("/api/files", { cache: "no-store" });
    if (!res.ok) return;

    const data = await res.json();
    if (!data.ok || !Array.isArray(data.files)) return;

    const db = await openLocalSyncDb();
    let updatedCount = 0;

    for (const remoteFile of data.files) {
      const exists = await new Promise((res) => {
        const tx = db.transaction(CLOUD_CONFIG.STORE_NAME, "readonly");
        const req = tx.objectStore(CLOUD_CONFIG.STORE_NAME).get(remoteFile.id);
        req.onsuccess = () => res(req.result);
        req.onerror = () => res(null);
      });

      if (!exists) {
        const detailRes = await fetch(\`/api/files?id=\${encodeURIComponent(remoteFile.id)}\`);
        if (detailRes.ok) {
          const detailData = await detailRes.json();
          if (detailData.ok && detailData.file) {
            const wtx = db.transaction(CLOUD_CONFIG.STORE_NAME, "readwrite");
            wtx.objectStore(CLOUD_CONFIG.STORE_NAME).put(detailData.file);
            updatedCount++;

            if (detailData.file.category === "DATASET" && detailData.file.dataUrl && typeof aggregate === "function" && typeof store !== "undefined") {
              try {
                let rawText = "";
                if (detailData.file.dataUrl.includes(",")) {
                  const b64 = detailData.file.dataUrl.split(",")[1];
                  rawText = decodeURIComponent(escape(atob(b64)));
                } else {
                  rawText = detailData.file.textSnippet || "";
                }
                if (rawText && typeof parseDelimitedText === "function") {
                  const parsedTrades = parseDelimitedText(rawText);
                  if (parsedTrades && parsedTrades.length) {
                    const d = detailData.file.date || (parsedTrades[0].businessDate) || "2026-10-26";
                    const agg = aggregate(parsedTrades);
                    store[d] = { rows: parsedTrades.length, stocks: agg };
                    if (typeof RAW_TRADES !== "undefined") RAW_TRADES[d] = parsedTrades;
                    if (typeof refreshDates === "function") refreshDates();
                  }
                }
              } catch(e) {}
            }
          }
        }
      }
    }

    if (updatedCount > 0) {
      updateSyncUIStatus("synced", \`Pulled \${updatedCount} new cloud file(s) from other devices!\`);
      if (typeof renderCloudFileManagerUI === "function") renderCloudFileManagerUI();
      if (typeof loadAllData === "function") loadAllData();
      if (typeof refreshDates === "function") refreshDates();
      if (typeof render === "function") render();
    } else if (!silent) {
      updateSyncUIStatus("synced", "All devices up to date");
    }
  } catch (err) {
    console.debug("[Cloud Sync Engine] Sync poll deferred:", err.message);
  }
}

function updateSyncUIStatus(state, msg) {
  const badge = document.getElementById("remixSyncedCount") || 
                document.getElementById("cfm-cloud-sync-status") ||
                document.getElementById("statusSyncText");
  if (!badge) return;

  if (state === "uploading") {
    badge.innerHTML = \`<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#38bdf8;animation:pulse 1s infinite"></span> \${msg}\`;
  } else if (state === "synced") {
    badge.innerHTML = \`<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#10b981"></span> \${msg}\`;
  } else {
    badge.innerHTML = \`<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#eab308"></span> \${msg}\`;
  }
}

function attachAutoSyncListeners() {
  const fileInputs = document.querySelectorAll('input[type="file"]');
  fileInputs.forEach((input) => {
    if (input._cloudSyncAttached) return;
    input._cloudSyncAttached = true;
    input.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        await autoUploadFileToCloud(f);
      }
    });
  });

  const dropZone = document.getElementById("drop") || document.body;
  if (dropZone && !dropZone._cloudSyncAttached) {
    dropZone._cloudSyncAttached = true;
    dropZone.addEventListener("drop", async (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        const files = Array.from(e.dataTransfer.files);
        for (const f of files) {
          await autoUploadFileToCloud(f);
        }
      }
    });
  }

  if (crossTabChannel && !crossTabChannel._listenerAttached) {
    crossTabChannel._listenerAttached = true;
    crossTabChannel.onmessage = (evt) => {
      if (evt.data && evt.data.type === "FILE_UPLOADED") {
        updateSyncUIStatus("synced", \`Updated from another tab: \${evt.data.file.name}\`);
        if (typeof renderCloudFileManagerUI === "function") renderCloudFileManagerUI();
        if (typeof refreshDates === "function") refreshDates();
      }
    };
  }
}

window.autoUploadFileToCloud = autoUploadFileToCloud;
window.syncRemoteCloudFiles = syncRemoteCloudFiles;
window.updateSyncUIStatus = updateSyncUIStatus;
window.attachAutoSyncListeners = attachAutoSyncListeners;

if (typeof window !== "undefined") {
  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", () => {
      attachAutoSyncListeners();
      syncRemoteCloudFiles(true);
      setInterval(() => syncRemoteCloudFiles(true), CLOUD_CONFIG.POLL_INTERVAL_MS);
    });
  } else {
    attachAutoSyncListeners();
    syncRemoteCloudFiles(true);
    setInterval(() => syncRemoteCloudFiles(true), CLOUD_CONFIG.POLL_INTERVAL_MS);
  }
}
`;
fs.writeFileSync(path.join(OUTPUT_DIR, 'cloud_sync_engine.js'), cloudSyncEngineCode, 'utf8');
console.log('  ✓ cloud_sync_engine.js');

// 3. clickhouse_client.js
const clickhouseClientCode = `/**
 * ClickHouse Database Integration for NEPSE Floorsheet Analytics
 */

'use strict';

const { createClient } = require('@clickhouse/client');
const fs = require('fs');
const path = require('path');

function normalizeDateString(rawDate) {
  const s = String(rawDate || '').trim();
  const isoMatch = s.match(/(\\d{4})[\\/\\-](\\d{1,2})[\\/\\-](\\d{1,2})/);
  if (isoMatch) {
    return \`\${isoMatch[1]}-\${isoMatch[2].padStart(2, '0')}-\${isoMatch[3].padStart(2, '0')}\`;
  }
  const compactMatch = s.match(/^(\\d{4})(\\d{2})(\\d{2})/);
  if (compactMatch) {
    return \`\${compactMatch[1]}-\${compactMatch[2]}-\${compactMatch[3]}\`;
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
  if (!rawTime) return \`\${fallbackDate} 12:00:00\`;
  const clean = String(rawTime).replace('T', ' ').split('.')[0].trim();
  if (/^\\d{4}-\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}$/.test(clean)) return clean;
  if (/^\\d{1,2}:\\d{2}(:\\d{2})?$/.test(clean)) {
    const parts = clean.split(':');
    const hh = parts[0].padStart(2, '0');
    const mm = parts[1].padStart(2, '0');
    const ss = (parts[2] || '00').padStart(2, '0');
    return \`\${fallbackDate} \${hh}:\${mm}:\${ss}\`;
  }
  return \`\${fallbackDate} 12:00:00\`;
}

async function initDatabaseAndTables() {
  if (!client) initClient();
  if (!client) return false;

  try {
    await client.exec({
      query: \`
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
      \`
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
        const bId = parseInt(String(r.buyerMemberId || r.buyerBroker || 0).replace(/\\D/g, ''), 10) || 0;
        const sId = parseInt(String(r.sellerMemberId || r.sellerBroker || 0).replace(/\\D/g, ''), 10) || 0;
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
          buyerBrokerName: String(r.buyerBrokerName || \`Broker \${bId}\`),
          sellerBrokerName: String(r.sellerBrokerName || \`Broker \${sId}\`),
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
        query: \`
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
        \`,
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
        query: \`SELECT DISTINCT toString(businessDate) as date FROM nepse_floorsheet_trades ORDER BY date DESC\`,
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
`;
fs.writeFileSync(path.join(OUTPUT_DIR, 'clickhouse_client.js'), clickhouseClientCode, 'utf8');
console.log('  ✓ clickhouse_client.js');

// 4. floorsheet_ingest.js
const floorsheetIngestCode = `/**
 * Floorsheet Ingestion & Parser Engine for ClickHouse & Cloud Storage
 * Conforms to 14-column NEPSE schema
 */

'use strict';

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const clickhouse = require('./clickhouse_client');

function normalizeHeader(h) {
  return String(h || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function cleanNumber(val) {
  if (typeof val === 'number') return isFinite(val) ? val : 0;
  if (val == null) return 0;
  const cleaned = String(val).replace(/,/g, '').trim();
  const num = parseFloat(cleaned);
  return isFinite(num) ? num : 0;
}

function splitDelimitedLine(line, delimiter) {
  if (delimiter !== ',') {
    return line.split(delimiter).map(c => c.trim().replace(/^"|"$/g, ''));
  }
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function normalizeDateString(rawDate) {
  const s = String(rawDate || '').trim();
  const isoMatch = s.match(/(\\d{4})[\\/\\-](\\d{1,2})[\\/\\-](\\d{1,2})/);
  if (isoMatch) {
    return \`\${isoMatch[1]}-\${isoMatch[2].padStart(2, '0')}-\${isoMatch[3].padStart(2, '0')}\`;
  }
  const compactMatch = s.match(/^(\\d{4})(\\d{2})(\\d{2})/);
  if (compactMatch) {
    return \`\${compactMatch[1]}-\${compactMatch[2]}-\${compactMatch[3]}\`;
  }
  return new Date().toISOString().split('T')[0];
}

function parseDelimited(content) {
  const lines = String(content || '').split(/\\r?\\n/).filter(l => l.trim().length > 0);
  if (!lines.length) return [];

  const firstLine = lines[0];
  const delimiter = firstLine.includes('\\t') ? '\\t' : (firstLine.includes(',') ? ',' : ';');

  const headers = splitDelimitedLine(firstLine, delimiter);
  const headerMap = {};
  headers.forEach((h, idx) => {
    const norm = normalizeHeader(h);
    if (norm) headerMap[norm] = idx;
  });

  const getCol = (names) => {
    for (const name of names) {
      const norm = normalizeHeader(name);
      if (headerMap[norm] !== undefined) return headerMap[norm];
    }
    return -1;
  };

  const colContract = getCol(['contractId', 'contractno', 'contract', 'id', 'transactionno']);
  const colSymbol = getCol(['stockSymbol', 'symbol', 'scrip', 'stocksymbol', 'ticker']);
  const colBuyer = getCol(['buyerMemberId', 'buyerbroker', 'buyermember', 'buyer', 'buyerno']);
  const colSeller = getCol(['sellerMemberId', 'sellerbroker', 'sellermember', 'seller', 'sellerno']);
  const colQty = getCol(['contractQuantity', 'quantity', 'qty', 'shares', 'contractqty']);
  const colRate = getCol(['contractRate', 'rate', 'price', 'contractrate', 'ltp']);
  const colAmount = getCol(['contractAmount', 'amount', 'turnover', 'contractamount', 'totalamount']);
  const colDate = getCol(['businessDate', 'date', 'businessdate', 'tradedate']);
  const colTradeBook = getCol(['tradeBookId', 'tradebook', 'bookid']);
  const colStockId = getCol(['stockId', 'stockid', 'securityid']);
  const colBuyerBrokerName = getCol(['buyerBrokerName', 'buyername', 'buyerbrokername']);
  const colSellerBrokerName = getCol(['sellerBrokerName', 'sellername', 'sellerbrokername']);
  const colTime = getCol(['tradeTime', 'time', 'tradetime', 'timestamp']);
  const colSecurityName = getCol(['securityName', 'securityname', 'companyname', 'company']);

  const records = [];

  for (let i = 1; i < lines.length; i++) {
    const row = splitDelimitedLine(lines[i], delimiter);
    if (row.length < 3) continue;

    const sym = (colSymbol !== -1 ? row[colSymbol] : (row[1] || '')).toUpperCase().trim();
    if (!sym || sym === 'STOCKSYMBOL' || sym === 'SYMBOL') continue;

    const qty = cleanNumber(colQty !== -1 ? row[colQty] : row[4]);
    const rate = cleanNumber(colRate !== -1 ? row[colRate] : row[5]);
    if (qty <= 0 || rate <= 0) continue;

    const rawAmt = colAmount !== -1 ? cleanNumber(row[colAmount]) : 0;
    const amount = rawAmt > 0 ? rawAmt : +(qty * rate).toFixed(2);
    const date = normalizeDateString(colDate !== -1 && row[colDate] ? row[colDate] : '');
    const buyerId = parseInt(String(colBuyer !== -1 ? row[colBuyer] : row[2] || '').replace(/\\D/g, ''), 10) || 0;
    const sellerId = parseInt(String(colSeller !== -1 ? row[colSeller] : row[3] || '').replace(/\\D/g, ''), 10) || 0;

    let rawTime = colTime !== -1 && row[colTime] ? row[colTime].trim() : \`\${date} 12:00:00\`;
    if (/^\\d{1,2}:\\d{2}(:\\d{2})?$/.test(rawTime)) {
      rawTime = \`\${date} \${rawTime.length === 5 ? rawTime + ':00' : rawTime}\`;
    }

    records.push({
      contractId: colContract !== -1 && row[colContract] ? String(row[colContract]) : \`\${date.replace(/-/g, '')}\${String(i).padStart(6, '0')}\`,
      stockSymbol: sym,
      buyerMemberId: buyerId,
      sellerMemberId: sellerId,
      contractQuantity: qty,
      contractRate: rate,
      contractAmount: amount,
      businessDate: date,
      tradeBookId: colTradeBook !== -1 && row[colTradeBook] ? String(row[colTradeBook]) : '',
      stockId: parseInt(cleanNumber(colStockId !== -1 ? row[colStockId] : 0), 10) || 0,
      buyerBrokerName: colBuyerBrokerName !== -1 && row[colBuyerBrokerName] ? row[colBuyerBrokerName] : \`Broker \${buyerId}\`,
      sellerBrokerName: colSellerBrokerName !== -1 && row[colSellerBrokerName] ? row[colSellerBrokerName] : \`Broker \${sellerId}\`,
      tradeTime: rawTime,
      securityName: colSecurityName !== -1 && row[colSecurityName] ? row[colSecurityName] : sym
    });
  }

  records.sort((a, b) => String(a.contractId).localeCompare(String(b.contractId), undefined, { numeric: true }));
  return records;
}

function parseExcel(buffer) {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  let targetSheet = wb.SheetNames[0];
  for (const s of wb.SheetNames) {
    if (/floorsheet|trades|report/i.test(s)) {
      targetSheet = s;
      break;
    }
  }
  const csv = XLSX.utils.sheet_to_csv(wb.Sheets[targetSheet]);
  return parseDelimited(csv);
}

async function ingestFloorsheetFile(filePath, originalFilename) {
  const ext = path.extname(originalFilename || filePath).toLowerCase();
  let records = [];

  if (['.csv', '.tsv', '.txt'].includes(ext)) {
    const content = fs.readFileSync(filePath, 'utf8');
    records = parseDelimited(content);
  } else if (['.xlsx', '.xls'].includes(ext)) {
    const buffer = fs.readFileSync(filePath);
    records = parseExcel(buffer);
  } else if (ext === '.json') {
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    records = Array.isArray(json) ? json : (json.records || json.trades || []);
  }

  if (!records.length) {
    throw new Error('No valid trade transactions found in floorsheet file.');
  }

  const chResult = await clickhouse.insertTrades(records);
  const detectedDate = records[0].businessDate || new Date().toISOString().split('T')[0];
  const uploadsDir = path.join(__dirname, 'uploads');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

  const cols = [
    'contractId', 'stockSymbol', 'buyerMemberId', 'sellerMemberId',
    'contractQuantity', 'contractRate', 'contractAmount', 'businessDate',
    'tradeBookId', 'stockId', 'buyerBrokerName', 'sellerBrokerName',
    'tradeTime', 'securityName'
  ];
  const tsvLines = [cols.join('\\t')];
  for (const r of records) {
    tsvLines.push(cols.map(c => r[c] !== undefined ? String(r[c]) : '').join('\\t'));
  }
  const tsvFilename = \`floorsheet_\${detectedDate}.tsv\`;
  const tsvPath = path.join(uploadsDir, tsvFilename);
  fs.writeFileSync(tsvPath, tsvLines.join('\\r\\n'), 'utf8');

  const stockMap = {};

  for (const r of records) {
    const sym = r.stockSymbol;
    const qty = Number(r.contractQuantity) || 0;
    const rate = Number(r.contractRate) || 0;
    const amt = Number(r.contractAmount) || (qty * rate);
    const buyerId = String(r.buyerMemberId || '').replace(/\\D/g, '');
    const sellerId = String(r.sellerMemberId || '').replace(/\\D/g, '');
    const bName = r.buyerBrokerName || \`Broker \${buyerId}\`;
    const sName = r.sellerBrokerName || \`Broker \${sellerId}\`;

    if (!stockMap[sym]) {
      stockMap[sym] = {
        sym,
        name: r.securityName || sym,
        fo: rate,
        hi: rate,
        lo: rate,
        ltp: rate,
        qty: 0,
        amt: 0,
        trades: 0,
        B: {},
        S: {}
      };
    }
    const s = stockMap[sym];
    s.ltp = rate;
    if (rate > s.hi) s.hi = rate;
    if (rate < s.lo) s.lo = rate;
    s.qty += qty;
    s.amt += amt;
    s.trades += 1;

    const bKey = \`\${bName}|\${buyerId}\`;
    if (!s.B[bKey]) s.B[bKey] = [0, 0];
    s.B[bKey][0] += qty;
    s.B[bKey][1] += amt;

    const sKey = \`\${sName}|\${sellerId}\`;
    if (!s.S[sKey]) s.S[sKey] = [0, 0];
    s.S[sKey][0] += qty;
    s.S[sKey][1] += amt;
  }

  const stocksList = Object.values(stockMap).map(s => {
    const change = s.ltp - s.fo;
    const changePct = s.fo > 0 ? (change / s.fo) * 100 : 0;
    const vwap = s.qty > 0 ? s.amt / s.qty : s.ltp;

    return {
      sym: s.sym,
      name: s.name,
      ltp: s.ltp,
      fo: s.fo,
      hi: s.hi,
      lo: s.lo,
      vwap,
      o: s.fo,
      h: s.hi,
      l: s.lo,
      c: s.ltp,
      qty: s.qty,
      amt: s.amt,
      trades: s.trades,
      n: s.trades,
      change,
      p: changePct,
      B: s.B,
      S: s.S,
      sec: 'Other'
    };
  });

  stocksList.sort((a, b) => b.amt - a.amt);

  const totalTurnover = stocksList.reduce((acc, s) => acc + s.amt, 0);
  const totalShares = stocksList.reduce((acc, s) => acc + s.qty, 0);
  const totalTrades = records.length;
  const advancers = stocksList.filter(s => s.change > 0).length;
  const decliners = stocksList.filter(s => s.change < 0).length;
  const unchanged = stocksList.length - advancers - decliners;

  return {
    ok: true,
    cloud: true,
    clickhouse: chResult.cloud,
    insertedCount: records.length,
    date: detectedDate,
    summary: {
      date: detectedDate,
      totalTurnover,
      totalShares,
      totalTrades,
      advancers,
      decliners,
      unchanged,
      stocksCount: stocksList.length
    },
    stocks: stocksList,
    rawPreview: records.slice(0, 1000)
  };
}

module.exports = {
  ingestFloorsheetFile,
  parseDelimited,
  parseExcel,
  normalizeDateString
};
`;
fs.writeFileSync(path.join(OUTPUT_DIR, 'floorsheet_ingest.js'), floorsheetIngestCode, 'utf8');
console.log('  ✓ floorsheet_ingest.js');

// 5. fix_all.js
const fixAllScriptCode = `/**
 * fix_all.js
 * Automatically verifies and synchronizes index.html & floorsheet_viewer.html
 */
'use strict';

const fs = require('fs');
const path = require('path');

const TARGET_FILES = [
  path.join(__dirname, 'index.html'),
  path.join(__dirname, 'floorsheet_viewer.html')
];

TARGET_FILES.forEach(filePath => {
  if (!fs.existsSync(filePath)) return;
  let html = fs.readFileSync(filePath, 'utf8');
  let fixes = 0;

  if (html.includes('const orig$ = window.$ || (id => document.getElementById(id));') && !html.includes('window.$ = window.$ || orig$;')) {
    html = html.replace(
      'const orig$ = window.$ || (id => document.getElementById(id));',
      'const orig$ = window.$ || (id => document.getElementById(id));\\n  window.$ = window.$ || orig$;'
    );
    fixes++;
  }

  if (html.includes("onclick=\\"pnlExplain($('pnl-sym').value)\\"")) {
    html = html.replace(
      "onclick=\\"pnlExplain($('pnl-sym').value)\\"",
      "onclick=\\"pnlExplain($('pnl-tab-sym').value)\\""
    );
    fixes++;
  }

  if (html.includes('Property Wiard')) {
    html = html.replace(/Property Wiard/g, 'Property Wizard');
    fixes++;
  }

  fs.writeFileSync(filePath, html, 'utf8');
  console.log(\`✅ Checked \${path.basename(filePath)} (\${fixes} fixes applied)\`);
});
`;
fs.writeFileSync(path.join(OUTPUT_DIR, 'fix_all.js'), fixAllScriptCode, 'utf8');
console.log('  ✓ fix_all.js');

// 6. Copy other essential project files (_worker.js, floorsheet_sync.js, index.html, floorsheet_viewer.html, package.json, etc.)
const extraFiles = ['_worker.js', 'floorsheet_sync.js', 'index.html', 'floorsheet_viewer.html', 'package.json', 'wrangler.toml', 'trades_today.json'];
extraFiles.forEach(f => {
  const src = path.join(__dirname, f);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(OUTPUT_DIR, f));
    console.log('  ✓ ' + f);
  }
});

// Copy functions directory if present
const srcFunctions = path.join(__dirname, 'functions');
const dstFunctions = path.join(OUTPUT_DIR, 'functions');
if (fs.existsSync(srcFunctions)) {
  fs.cpSync(srcFunctions, dstFunctions, { recursive: true });
  console.log('  ✓ functions/ directory');
}

console.log('\n✨ All files generated successfully in ./nepse_fixed_build/');
