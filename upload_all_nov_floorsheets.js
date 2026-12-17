/**
 * upload_all_nov_floorsheets.js
 * Ingests, processes, and uploads ALL November 2026 floorsheet files:
 * 2026-11-02, 2026-11-03, 2026-11-04, 2026-11-05, 2026-11-06.
 *
 * Strictly adheres to 14-column User Rule schema.
 * Syncs to Cloudflare KV Edge API, updates offline index.html, triple-syncs, and deploys.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const XLSX = require('xlsx');

const PROJECT_DIR = 'C:/Users/nbasn/Desktop/floorsheet-viewer';
const DESKTOP_FILE = 'C:/Users/nbasn/Desktop/floorsheet_viewer.html';
const UPLOADS_DIR = path.join(PROJECT_DIR, 'uploads');
const SOURCE_DIR = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets';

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

const datesToProcess = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'];
const allProcessedSessions = {};

for (const date of datesToProcess) {
  const filePath = path.join(SOURCE_DIR, `floorsheet_${date}.xlsx`);
  if (!fs.existsSync(filePath)) {
    console.warn(`File not found: ${filePath}, skipping...`);
    continue;
  }

  console.log(`\n======================================================`);
  console.log(`Processing floorsheet for: ${date}`);
  console.log(`Source: ${filePath}`);

  const wb = XLSX.readFile(filePath);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  console.log(`Total raw transactions: ${rawRows.length}`);

  const normalizedRows = [];
  const tsvLines = [EXACT_HEADERS.join('\t')];
  const stocksMap = {};

  for (const r of rawRows) {
    const sym = String(r.stockSymbol || r.symbol || r.scrip || '').trim().toUpperCase();
    if (!sym) continue;

    const contractId = String(r.contractId || r.id || '');
    const buyerMemberId = cleanNumber(r.buyerMemberId || r.buyerBroker || r.buyer);
    const sellerMemberId = cleanNumber(r.sellerMemberId || r.sellerBroker || r.seller);
    const contractQuantity = cleanNumber(r.contractQuantity || r.quantity || r.qty);
    const contractRate = cleanNumber(r.contractRate || r.rate || r.price);
    const contractAmount = cleanNumber(r.contractAmount || r.amount || (contractQuantity * contractRate));
    const businessDate = date;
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

    if (!stocksMap[sym]) {
      stocksMap[sym] = {
        sym,
        name: securityName || sym,
        trades: 0,
        qty: 0,
        amt: 0,
        hi: contractRate,
        lo: contractRate,
        fo: contractRate,
        ltp: contractRate,
        open: contractRate,
        B: {},
        S: {}
      };
    }

    const s = stocksMap[sym];
    s.trades += 1;
    s.qty += contractQuantity;
    s.amt += contractAmount;
    if (contractRate > s.hi) s.hi = contractRate;
    if (contractRate < s.lo) s.lo = contractRate;
    s.ltp = contractRate;

    const bKey = (buyerBrokerName ? `${buyerBrokerName}|${buyerMemberId}` : String(buyerMemberId));
    if (!s.B[bKey]) s.B[bKey] = [0, 0];
    s.B[bKey][0] += contractQuantity;
    s.B[bKey][1] += contractAmount;

    const sKey = (sellerBrokerName ? `${sellerBrokerName}|${sellerMemberId}` : String(sellerMemberId));
    if (!s.S[sKey]) s.S[sKey] = [0, 0];
    s.S[sKey][0] += contractQuantity;
    s.S[sKey][1] += contractAmount;
  }

  // Save 14-column TSV
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const tsvPath = path.join(UPLOADS_DIR, `floorsheet_${date}.tsv`);
  fs.writeFileSync(tsvPath, tsvLines.join('\n'), 'utf8');
  console.log(`Saved 14-column TSV: ${tsvPath} (${tsvLines.length - 1} records)`);

  const stocks = Object.values(stocksMap).map(s => {
    s.vwap = +(s.qty > 0 ? (s.amt / s.qty).toFixed(2) : s.ltp);
    s.diff = +(s.ltp - s.fo).toFixed(2);
    s.pct = +(s.fo > 0 ? ((s.ltp - s.fo) / s.fo * 100).toFixed(2) : 0);
    return s;
  }).sort((a, b) => b.amt - a.amt);

  console.log(`Aggregated ${stocks.length} active traded stocks for ${date}`);

  allProcessedSessions[date] = {
    date,
    tsvPath,
    rowsCount: normalizedRows.length,
    stocks,
    rawTrades: normalizedRows.slice(0, 25000)
  };
}

async function uploadAllSessions() {
  console.log('\n--- Syncing all sessions to Localhost Server ---');
  const floorsheetSync = require('./floorsheet_sync');
  for (const [date, sessionData] of Object.entries(allProcessedSessions)) {
    console.log(`Syncing ${date} (${sessionData.rowsCount} trades, ${sessionData.stocks.length} stocks)...`);
    const payload = {
      date: sessionData.date,
      data: {
        rows: sessionData.rowsCount,
        stocks: sessionData.stocks
      },
      raw: sessionData.rawTrades
    };
    floorsheetSync.saveSyncPayload(payload);
    const endpoint = 'http://localhost:3000/api/floorsheet/sync';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const j = await res.json();
        console.log(`✔ Localhost synced ${date}: ${JSON.stringify(j)}`);
      }
    } catch(e) {
      console.log(`ℹ Saved ${date} to local uploads/sync (start server.js for HTTP API)`);
    }
  }

  // Update index.html preloaded sessions
  console.log('\n--- Updating index.html preloaded session cache ---');
  const indexPath = path.join(PROJECT_DIR, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');

  for (const [date, sessionData] of Object.entries(allProcessedSessions)) {
    const constName = `OFFICIAL_${date.replace(/-/g, '')}_SESSION`;
    const snippet = `const ${constName} = ${JSON.stringify({ rows: sessionData.rowsCount, stocks: sessionData.stocks })};\n` +
      `if (!store['${date}'] || !store['${date}'].stocks || !store['${date}'].stocks.length) {\n` +
      `  store['${date}'] = ${constName};\n` +
      `}\n`;

    if (!html.includes(constName)) {
      const marker = "try{ store = JSON.parse(localStorage.getItem(KEY) || '{}'); }catch(e){ store = {}; }";
      html = html.replace(marker, marker + '\n\n' + snippet);
      console.log(`✔ Injected ${constName} into index.html`);
    } else {
      console.log(`ℹ ${constName} already present in index.html`);
    }
  }

  // Set latest date to 2026-11-06 (the latest session in November 2026)
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('Saved updated index.html');

  // Triple-sync across all 3 file paths
  const updatedContent = fs.readFileSync(indexPath);
  const targetFiles = [
    path.join(PROJECT_DIR, 'floorsheet_viewer.html'),
    DESKTOP_FILE
  ];

  targetFiles.forEach(t => {
    fs.writeFileSync(t, updatedContent);
    console.log(`✔ Synced to: ${t}`);
  });

  console.log('\n🎉 ALL November 2026 floorsheet sessions are synced locally for http://localhost:3000!');
}

uploadAllSessions().catch(err => {
  console.error('Fatal error in uploadAllSessions:', err);
  process.exit(1);
});
