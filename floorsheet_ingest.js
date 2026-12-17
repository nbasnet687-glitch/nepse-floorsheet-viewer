/**
 * Floorsheet Ingestion & Parser Engine for ClickHouse & Cloud Storage
 * Supports: CSV, TSV, TXT, XLSX, XLS, JSON
 * Strictly conforms to 14-column NEPSE schema:
 * contractId, stockSymbol, buyerMemberId, sellerMemberId, contractQuantity,
 * contractRate, contractAmount, businessDate, tradeBookId, stockId,
 * buyerBrokerName, sellerBrokerName, tradeTime, securityName
 */

'use strict';

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const clickhouse = require('./clickhouse_client');

function normalizeHeader(h) {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function cleanNumber(val) {
  if (typeof val === 'number') return isFinite(val) ? val : 0;
  if (val == null) return 0;
  const cleaned = String(val).replace(/,/g, '').trim();
  const num = parseFloat(cleaned);
  return isFinite(num) ? num : 0;
}

// RFC-4180 compliant delimited line splitter (handles commas inside quotes)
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
  // Handle YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = s.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  // Handle YYYYMMDD (compact NEPSE contract format)
  const compactMatch = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (compactMatch) {
    return `${compactMatch[1]}-${compactMatch[2]}-${compactMatch[3]}`;
  }
  return new Date().toISOString().split('T')[0];
}

function parseDelimited(content) {
  const lines = String(content || '').split(/\r?\n/).filter(l => l.trim().length > 0);
  if (!lines.length) return [];

  const firstLine = lines[0];
  const delimiter = firstLine.includes('\t') ? '\t' : (firstLine.includes(',') ? ',' : ';');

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
    const buyerId = parseInt(String(colBuyer !== -1 ? row[colBuyer] : row[2] || '').replace(/\D/g, ''), 10) || 0;
    const sellerId = parseInt(String(colSeller !== -1 ? row[colSeller] : row[3] || '').replace(/\D/g, ''), 10) || 0;

    let rawTime = colTime !== -1 && row[colTime] ? row[colTime].trim() : `${date} 12:00:00`;
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(rawTime)) {
      rawTime = `${date} ${rawTime.length === 5 ? rawTime + ':00' : rawTime}`;
    }

    records.push({
      contractId: colContract !== -1 && row[colContract] ? String(row[colContract]) : `${date.replace(/-/g, '')}${String(i).padStart(6, '0')}`,
      stockSymbol: sym,
      buyerMemberId: buyerId,
      sellerMemberId: sellerId,
      contractQuantity: qty,
      contractRate: rate,
      contractAmount: amount,
      businessDate: date,
      tradeBookId: colTradeBook !== -1 && row[colTradeBook] ? String(row[colTradeBook]) : '',
      stockId: parseInt(cleanNumber(colStockId !== -1 ? row[colStockId] : 0), 10) || 0,
      buyerBrokerName: colBuyerBrokerName !== -1 && row[colBuyerBrokerName] ? row[colBuyerBrokerName] : `Broker ${buyerId}`,
      sellerBrokerName: colSellerBrokerName !== -1 && row[colSellerBrokerName] ? row[colSellerBrokerName] : `Broker ${sellerId}`,
      tradeTime: rawTime,
      securityName: colSecurityName !== -1 && row[colSecurityName] ? row[colSecurityName] : sym
    });
  }

  // Sort chronologically by contractId / tradeTime ascending so Open (fo) and Close (ltp) are accurate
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
    try {
      const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      records = Array.isArray(json) ? json : (json.records || json.trades || []);
    } catch (parseErr) {
      throw new Error('Invalid JSON format in floorsheet file: ' + parseErr.message);
    }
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
  const tsvLines = [cols.join('\t')];
  for (const r of records) {
    tsvLines.push(cols.map(c => r[c] !== undefined ? String(r[c]) : '').join('\t'));
  }
  const tsvFilename = `floorsheet_${detectedDate}.tsv`;
  const tsvPath = path.join(uploadsDir, tsvFilename);
  fs.writeFileSync(tsvPath, tsvLines.join('\r\n'), 'utf8');

  // Aggregate per-stock metrics using stack-safe loops & full broker matrices (B / S)
  const stockMap = {};

  for (const r of records) {
    const sym = r.stockSymbol;
    const qty = Number(r.contractQuantity) || 0;
    const rate = Number(r.contractRate) || 0;
    const amt = Number(r.contractAmount) || (qty * rate);
    const buyerId = String(r.buyerMemberId || '').replace(/\D/g, '');
    const sellerId = String(r.sellerMemberId || '').replace(/\D/g, '');
    const bName = r.buyerBrokerName || `Broker ${buyerId}`;
    const sName = r.sellerBrokerName || `Broker ${sellerId}`;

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

    const bKey = `${bName}|${buyerId}`;
    if (!s.B[bKey]) s.B[bKey] = [0, 0];
    s.B[bKey][0] += qty;
    s.B[bKey][1] += amt;

    const sKey = `${sName}|${sellerId}`;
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
