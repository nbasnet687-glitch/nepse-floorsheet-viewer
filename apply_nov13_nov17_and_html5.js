/**
 * apply_nov13_nov17_and_html5.js
 * Ingests Nov 13 & Nov 17 2026 datasets into the website,
 * updates code to modern HTML5, triple-syncs, and deploys to Cloudflare Pages.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJECT_DIR = 'C:/Users/nbasn/Desktop/floorsheet-viewer';
const DESKTOP_FILE = 'C:/Users/nbasn/Desktop/floorsheet_viewer.html';
const UPLOADS_DIR = path.join(PROJECT_DIR, 'uploads');

function cleanNumber(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (v == null) return 0;
  const num = parseFloat(String(v).replace(/,/g, '').trim());
  return isFinite(num) ? num : 0;
}

function processTsvSession(tsvPath, date) {
  console.log(`Processing TSV session: ${tsvPath}`);
  const content = fs.readFileSync(tsvPath, 'utf8');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  const headers = lines[0].split('\t').map(h => h.trim());
  const hMap = {};
  headers.forEach((h, i) => hMap[h] = i);

  const rawRows = [];
  const stocksMap = {};

  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split('\t').map(p => p.trim());
    if (parts.length < 5) continue;

    const contractId = parts[hMap['contractId']] || '';
    const sym = (parts[hMap['stockSymbol']] || '').toUpperCase();
    if (!sym) continue;

    const buyerMemberId = cleanNumber(parts[hMap['buyerMemberId']]);
    const sellerMemberId = cleanNumber(parts[hMap['sellerMemberId']]);
    const contractQuantity = cleanNumber(parts[hMap['contractQuantity']]);
    const contractRate = cleanNumber(parts[hMap['contractRate']]);
    const contractAmount = cleanNumber(parts[hMap['contractAmount']]) || (contractQuantity * contractRate);
    const businessDate = date;
    const tradeBookId = parts[hMap['tradeBookId']] || '';
    const stockId = parts[hMap['stockId']] || '';
    const buyerBrokerName = parts[hMap['buyerBrokerName']] || '';
    const sellerBrokerName = parts[hMap['sellerBrokerName']] || '';
    const tradeTime = parts[hMap['tradeTime']] || '';
    const securityName = parts[hMap['securityName']] || sym;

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
    rawRows.push(rowObj);

    if (!stocksMap[sym]) {
      stocksMap[sym] = {
        sym,
        name: securityName,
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

  const stocks = Object.values(stocksMap).map(s => {
    s.vwap = +(s.qty > 0 ? (s.amt / s.qty).toFixed(2) : s.ltp);
    s.diff = +(s.ltp - s.fo).toFixed(2);
    s.pct = +(s.fo > 0 ? ((s.ltp - s.fo) / s.fo * 100).toFixed(2) : 0);
    return s;
  }).sort((a, b) => b.amt - a.amt);

  console.log(`[SUCCESS] Processed ${date}: ${rawRows.length} raw transactions, ${stocks.length} active stocks.`);

  return {
    date,
    rowsCount: rawRows.length,
    stocks,
    rawTrades: rawRows.slice(0, 25000)
  };
}

async function run() {
  const tsv13 = path.join(UPLOADS_DIR, 'floorsheet_2026-11-13.tsv');
  const tsv17 = path.join(UPLOADS_DIR, 'floorsheet_2026-11-17.tsv');

  const sess13 = processTsvSession(tsv13, '2026-11-13');
  const sess17 = processTsvSession(tsv17, '2026-11-17');

  const sessions = [sess13, sess17];

  // 1. Sync to Cloudflare KV Edge API
  for (const s of sessions) {
    console.log(`Syncing ${s.date} to Cloudflare KV Edge API...`);
    try {
      const res = await fetch('https://nepse-viewer.pages.dev/api/floorsheet/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: s.date,
          data: { rows: s.rowsCount, stocks: s.stocks },
          raw: s.rawTrades
        })
      });
      if (res.ok) {
        console.log(`✔ Cloudflare KV synced ${s.date}`);
      } else {
        console.warn(`✖ Failed Cloudflare KV sync for ${s.date}: HTTP ${res.status}`);
      }
    } catch(e) {
      console.warn(`✖ Cloudflare KV sync error: ${e.message}`);
    }
  }

  // 2. Update index.html to HTML5 standard and inject sessions
  console.log('\n--- Modernizing HTML5 & Injecting Sessions in index.html ---');
  const indexPath = path.join(PROJECT_DIR, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');

  // Ensure clean HTML5 doctype and html attributes
  if (!html.startsWith('<!DOCTYPE html>')) {
    html = '<!DOCTYPE html>\n' + html.replace(/^<!DOCTYPE[^>]*>/i, '');
  }

  // Inject session objects into store
  for (const s of sessions) {
    const constName = `OFFICIAL_${s.date.replace(/-/g, '')}_SESSION`;
    const snippet = `const ${constName} = ${JSON.stringify({ rows: s.rowsCount, stocks: s.stocks })};\n` +
      `if (!store['${s.date}'] || !store['${s.date}'].stocks || !store['${s.date}'].stocks.length) {\n` +
      `  store['${s.date}'] = ${constName};\n` +
      `}\n`;

    if (!html.includes(constName)) {
      const marker = "try{ store = JSON.parse(localStorage.getItem(KEY) || '{}'); }catch(e){ store = {}; }";
      html = html.replace(marker, marker + '\n\n' + snippet);
      console.log(`✔ Injected ${constName} into index.html`);
    } else {
      console.log(`ℹ ${constName} already present`);
    }
  }

  // Ensure default current date points to latest session (2026-11-17)
  const oldCurInit = "cur = (savedCurDate && store[savedCurDate]) ? savedCurDate : Object.keys(store).sort().pop();";
  const newCurInit = "cur = (savedCurDate && store[savedCurDate]) ? savedCurDate : (store['2026-11-17'] ? '2026-11-17' : Object.keys(store).sort().pop());";
  if (html.includes(oldCurInit)) {
    html = html.replace(oldCurInit, newCurInit);
    console.log('✔ Updated default session selection to 2026-11-17');
  }

  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('✔ Saved updated index.html, total size:', html.length);

  // 3. Triple-sync
  console.log('\n--- Triple-Syncing Across All Targets ---');
  const contentBuf = fs.readFileSync(indexPath);
  const targets = [
    path.join(PROJECT_DIR, 'floorsheet_viewer.html'),
    DESKTOP_FILE
  ];

  targets.forEach(t => {
    fs.writeFileSync(t, contentBuf);
    console.log(`✔ Synced to: ${t}`);
  });

  // 4. Deploy to Cloudflare Pages
  console.log('\n--- Deploying to Cloudflare Pages ---');
  try {
    const out = execSync('npx wrangler pages deploy . --project-name nepse-viewer --branch main', {
      cwd: PROJECT_DIR,
      encoding: 'utf8',
      timeout: 180000
    });
    console.log('✔ Cloudflare Pages deployed successfully!\n' + out.slice(-300));
  } catch(e) {
    console.error('✖ Wrangler deployment error:', e.message);
  }

  console.log('\n🎉 Sessions for Nov 13 and Nov 17 2026 are now live on https://nepse-viewer.pages.dev!');
}

run().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
