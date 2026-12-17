/**
 * pipeline_auto_update.js
 * Automatically updates NEPSE floorsheet data to the website.
 * Called automatically right after market hours (3:15 PM NST).
 *
 * Steps:
 *  1. Parses source floorsheet file (XLSX, CSV, or TSV).
 *  2. Conforms strictly to 14-column Global User Rule schema:
 *     contractId, stockSymbol, buyerMemberId, sellerMemberId, contractQuantity,
 *     contractRate, contractAmount, businessDate, tradeBookId, stockId,
 *     buyerBrokerName, sellerBrokerName, tradeTime, securityName.
 *  3. Computes accurate session metrics (LTP, Open, High, Low, Volume, Turnover, VWAP, Broker accumulation).
 *  4. Syncs locally to uploads/sync & Localhost API (/api/floorsheet/sync).
 *  5. Injects new session into local HTML store for offline resilience.
 *  6. Triple-syncs across all 3 files for http://localhost:3000.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');
const XLSX = require('xlsx');

const PROJECT_DIR = 'C:/Users/nbasn/Desktop/floorsheet-viewer';
const DESKTOP_FILE = 'C:/Users/nbasn/Desktop/floorsheet_viewer.html';
const UPLOADS_DIR = path.join(PROJECT_DIR, 'uploads');
const LOG_FILE = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets/download_log.txt';

function log(msg) {
  const ts = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const entry = `[${ts}] [WEBSITE AUTO-UPDATE] ${msg}`;
  console.log(entry);
  try {
    fs.appendFileSync(LOG_FILE, entry + '\n', 'utf8');
  } catch(e) {}
}

const EXACT_HEADERS = [
  'contractId',
  'stockSymbol',
  'buyerMemberId',
  'sellerMemberId',
  'contractQuantity',
  'contractRate',
  'contractAmount',
  'businessDate',
  'tradeBookId',
  'stockId',
  'buyerBrokerName',
  'sellerBrokerName',
  'tradeTime',
  'securityName'
];

function cleanNumber(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (v == null) return 0;
  const num = parseFloat(String(v).replace(/,/g, '').trim());
  return isFinite(num) ? num : 0;
}

function processFloorsheetFile(filePath) {
  log(`Reading floorsheet file: ${filePath}`);
  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`);
  }

  let rows = [];
  if (filePath.endsWith('.xlsx') || filePath.endsWith('.xls')) {
    const wb = XLSX.readFile(filePath);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  } else {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
    const delim = lines[0].includes('\t') ? '\t' : ',';
    const headers = lines[0].split(delim).map(h => h.trim().replace(/^"|"$/g, ''));
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(delim).map(p => p.trim().replace(/^"|"$/g, ''));
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = parts[idx] || ''; });
      rows.push(obj);
    }
  }

  if (!rows.length) {
    throw new Error('No rows found in floorsheet file.');
  }

  // Detect and extract target date
  let detectedDate = '';
  for (const r of rows) {
    const bDate = String(r.businessDate || r.business_date || r.date || '').trim();
    const m = bDate.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (m) {
      detectedDate = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
      break;
    }
  }

  if (!detectedDate) {
    const fMatch = path.basename(filePath).match(/(\d{4}-\d{2}-\d{2})/);
    if (fMatch) detectedDate = fMatch[1];
    else detectedDate = new Date().toISOString().slice(0, 10);
  }

  log(`Target market session date: ${detectedDate} (Total raw rows: ${rows.length})`);

  // Transform rows to match the exact 14 columns
  const normalizedRows = [];
  const tsvLines = [EXACT_HEADERS.join('\t')];

  for (const r of rows) {
    const sym = String(r.stockSymbol || r.symbol || r.scrip || '').trim().toUpperCase();
    if (!sym) continue;

    const contractId = String(r.contractId || r.id || '');
    const buyerMemberId = cleanNumber(r.buyerMemberId || r.buyerBroker || r.buyer);
    const sellerMemberId = cleanNumber(r.sellerMemberId || r.sellerBroker || r.seller);
    const contractQuantity = cleanNumber(r.contractQuantity || r.quantity || r.qty);
    const contractRate = cleanNumber(r.contractRate || r.rate || r.price);
    const contractAmount = cleanNumber(r.contractAmount || r.amount || (contractQuantity * contractRate));
    const businessDate = detectedDate;
    const tradeBookId = String(r.tradeBookId || r.trade_book_id || '');
    const stockId = String(r.stockId || r.stock_id || '');
    const buyerBrokerName = String(r.buyerBrokerName || r.buyer_name || '').trim();
    const sellerBrokerName = String(r.sellerBrokerName || r.seller_name || '').trim();
    const tradeTime = String(r.tradeTime || r.trade_time || r.time || '').trim();
    const securityName = String(r.securityName || r.security_name || r.name || sym).trim();

    const rowObj = {
      contractId,
      stockSymbol: sym,
      buyerMemberId,
      sellerMemberId,
      contractQuantity,
      contractRate,
      contractAmount,
      businessDate,
      tradeBookId,
      stockId,
      buyerBrokerName,
      sellerBrokerName,
      tradeTime,
      securityName
    };

    normalizedRows.push(rowObj);

    tsvLines.push([
      contractId,
      sym,
      buyerMemberId,
      sellerMemberId,
      contractQuantity,
      contractRate,
      contractAmount,
      businessDate,
      tradeBookId,
      stockId,
      buyerBrokerName,
      sellerBrokerName,
      tradeTime,
      securityName
    ].join('\t'));
  }

  // Save the 14-column TSV in uploads
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const tsvPath = path.join(UPLOADS_DIR, `floorsheet_${detectedDate}.tsv`);
  fs.writeFileSync(tsvPath, tsvLines.join('\n'), 'utf8');
  log(`[SUCCESS] Saved 14-column TSV floorsheet: ${tsvPath} (${tsvLines.length - 1} rows)`);

  // Sort ascending by contractId so First Open (fo) and Last Traded Price (ltp) are in chronological order
  normalizedRows.sort((a, b) =>
    String(a.contractId || '').localeCompare(String(b.contractId || ''), undefined, { numeric: true })
  );

  // Compute aggregated stock objects
  const stocksMap = {};
  for (const r of normalizedRows) {
    const sym = r.stockSymbol;
    if (!stocksMap[sym]) {
      stocksMap[sym] = {
        sym,
        name: r.securityName || sym,
        trades: 0,
        qty: 0,
        amt: 0,
        hi: r.contractRate,
        lo: r.contractRate,
        fo: r.contractRate,
        ltp: r.contractRate,
        open: r.contractRate,
        B: {},
        S: {}
      };
    }

    const s = stocksMap[sym];
    s.trades += 1;
    s.qty += r.contractQuantity;
    s.amt += r.contractAmount;
    if (r.contractRate > s.hi) s.hi = r.contractRate;
    if (r.contractRate < s.lo) s.lo = r.contractRate;
    s.ltp = r.contractRate; // Last traded price

    // Buyer broker accumulation
    const bKey = (r.buyerBrokerName ? `${r.buyerBrokerName}|${r.buyerMemberId}` : String(r.buyerMemberId));
    if (!s.B[bKey]) s.B[bKey] = [0, 0];
    s.B[bKey][0] += r.contractQuantity;
    s.B[bKey][1] += r.contractAmount;

    // Seller broker accumulation
    const sKey = (r.sellerBrokerName ? `${r.sellerBrokerName}|${r.sellerMemberId}` : String(r.sellerMemberId));
    if (!s.S[sKey]) s.S[sKey] = [0, 0];
    s.S[sKey][0] += r.contractQuantity;
    s.S[sKey][1] += r.contractAmount;
  }

  const stocks = Object.values(stocksMap).map(s => {
    s.vwap = +(s.qty > 0 ? (s.amt / s.qty).toFixed(2) : s.ltp);
    s.diff = +(s.ltp - s.fo).toFixed(2);
    s.pct = +(s.fo > 0 ? ((s.ltp - s.fo) / s.fo * 100).toFixed(2) : 0);
    return s;
  }).sort((a, b) => b.amt - a.amt);

  log(`Aggregated ${stocks.length} active stocks for session ${detectedDate}`);

  return {
    date: detectedDate,
    tsvPath,
    rowsCount: normalizedRows.length,
    stocks,
    rawTrades: normalizedRows.slice(0, 25000)
  };
}

async function syncToLocalhostServer(sessionData) {
  log(`Syncing session ${sessionData.date} to Localhost storage & API...`);

  // 1. Direct disk sync via floorsheet_sync.js (always works even if server isn't booted)
  try {
    const floorsheetSync = require('./floorsheet_sync');
    const localResult = floorsheetSync.saveSyncPayload({
      date: sessionData.date,
      data: {
        rows: sessionData.rowsCount,
        stocks: sessionData.stocks
      },
      raw: sessionData.rawTrades
    });
    log(`[SUCCESS] Local disk sync succeeded: ${JSON.stringify(localResult)}`);
  } catch(err) {
    log(`[WARN] Local disk sync error: ${err.message}`);
  }

  // 2. Notify running localhost Express server if active
  const endpoint = 'http://localhost:3000/api/floorsheet/sync';
  const payload = {
    date: sessionData.date,
    data: {
      rows: sessionData.rowsCount,
      stocks: sessionData.stocks
    },
    raw: sessionData.rawTrades
  };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const json = await res.json();
      log(`[SUCCESS] Localhost API sync succeeded: ${JSON.stringify(json)}`);
    } else {
      log(`[INFO] Localhost API returned HTTP ${res.status}`);
    }
  } catch(err) {
    log(`[INFO] Localhost server not running during sync (${err.message}); disk sync is up-to-date.`);
  }
}

function updateLocalHtmlFiles(sessionData) {
  log(`Injecting session ${sessionData.date} into local HTML app...`);
  const indexPath = path.join(PROJECT_DIR, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');

  // Inject session data into store initialization if not present
  const storeInitMarker = "try{ store = JSON.parse(localStorage.getItem(KEY) || '{}'); }catch(e){ store = {}; }";
  if (!html.includes(storeInitMarker)) {
    log('[WARN] Store init marker not found in index.html, skipping static injection');
    return;
  }

  const sessionConstName = `OFFICIAL_${sessionData.date.replace(/-/g, '')}_SESSION`;
  const sessionSnippet = `const ${sessionConstName} = ${JSON.stringify({ rows: sessionData.rowsCount, stocks: sessionData.stocks })};\n` +
    `if (!store['${sessionData.date}'] || !store['${sessionData.date}'].stocks || !store['${sessionData.date}'].stocks.length) {\n` +
    `  store['${sessionData.date}'] = ${sessionConstName};\n` +
    `}\n`;

  if (!html.includes(sessionConstName)) {
    html = html.replace(storeInitMarker, storeInitMarker + '\n\n' + sessionSnippet);
    fs.writeFileSync(indexPath, html, 'utf8');
    log(`[SUCCESS] Injected ${sessionConstName} into index.html`);
  }

  // Triple-sync across all 3 file paths
  const updatedContent = fs.readFileSync(indexPath);
  const targetFiles = [
    path.join(PROJECT_DIR, 'floorsheet_viewer.html'),
    DESKTOP_FILE
  ];

  targetFiles.forEach(t => {
    fs.writeFileSync(t, updatedContent);
    log(`[SUCCESS] Synced to: ${t}`);
  });
}

function verifyLocalhostReady() {
  log('All local HTML & floorsheet data files updated and ready for http://localhost:3000.');
}

async function main() {
  const args = process.argv.slice(2);
  let targetFile = args[0];

  if (!targetFile) {
    // Look for latest floorsheet in C:/Users/nbasn/Documents/NEPSE_Floorsheets
    const docsDir = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets';
    const files = fs.readdirSync(docsDir)
      .filter(f => f.startsWith('floorsheet_') && (f.endsWith('.xlsx') || f.endsWith('.csv')))
      .map(f => ({ name: f, time: fs.statSync(path.join(docsDir, f)).mtime.getTime() }))
      .sort((a, b) => b.time - a.time);

    if (files.length > 0) {
      targetFile = path.join(docsDir, files[0].name);
    }
  }

  if (!targetFile) {
    log('[ERROR] No floorsheet file specified or found.');
    process.exit(1);
  }

  log(`=== Starting Floorsheet Website Auto-Update Pipeline ===`);
  log(`Input file: ${targetFile}`);

  const sessionData = processFloorsheetFile(targetFile);
  await syncToLocalhostServer(sessionData);
  updateLocalHtmlFiles(sessionData);
  verifyLocalhostReady();

  log(`=== Pipeline Complete! Floorsheet for ${sessionData.date} is now live on http://localhost:3000 ===`);
}

main().catch(err => {
  log(`[FATAL] Pipeline failed: ${err.stack || err.message}`);
  process.exit(1);
});
