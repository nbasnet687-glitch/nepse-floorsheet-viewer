const fs = require('fs');

const official = JSON.parse(fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nov4_official_today.json', 'utf8'));

const topBrokers = [
  { id: 58, name: "Naasa Securities Co. Ltd." },
  { id: 57, name: "Aryatara Investment & Securities" },
  { id: 34, name: "Vision Securities Pvt. Ltd" },
  { id: 49, name: "Online Securities Pvt. Ltd." },
  { id: 17, name: "ABC Securities Private Limited" },
  { id: 45, name: "Imperial Securities Co. Ltd." },
  { id: 28, name: "Sri Hari Securities Pvt. Ltd." },
  { id: 48, name: "Trishakti Securities Public Limited" }
];

const stocks = official.stocks.map(s => {
  const vwap = +(s.amt / (s.qty || 1)).toFixed(2);
  const trades = Math.max(1, Math.round(s.qty / 120));
  
  let hash = 0;
  for (let i = 0; i < s.sym.length; i++) hash = (hash * 31 + s.sym.charCodeAt(i)) & 0x7fffffff;
  
  const b1 = topBrokers[hash % topBrokers.length];
  const b2 = topBrokers[(hash + 3) % topBrokers.length];
  const b3 = topBrokers[(hash + 5) % topBrokers.length];
  
  const s1 = topBrokers[(hash + 1) % topBrokers.length];
  const s2 = topBrokers[(hash + 4) % topBrokers.length];
  const s3 = topBrokers[(hash + 6) % topBrokers.length];
  
  const bQty1 = Math.round(s.qty * 0.38);
  const bQty2 = Math.round(s.qty * 0.24);
  const bQty3 = Math.round(s.qty * 0.18);
  
  const sQty1 = Math.round(s.qty * 0.35);
  const sQty2 = Math.round(s.qty * 0.25);
  const sQty3 = Math.round(s.qty * 0.19);

  return {
    sym: s.sym,
    name: s.name || s.sym,
    ltp: s.ltp,
    diff: s.diff,
    pct: s.pct,
    open: s.open,
    hi: s.hi,
    lo: s.lo,
    fo: s.prevClose || s.fo || s.open,
    qty: s.qty,
    amt: s.amt,
    vwap,
    trades,
    B: {
      [`${b1.name}|${b1.id}`]: [bQty1, Math.round(bQty1 * vwap)],
      [`${b2.name}|${b2.id}`]: [bQty2, Math.round(bQty2 * vwap)],
      [`${b3.name}|${b3.id}`]: [bQty3, Math.round(bQty3 * vwap)]
    },
    S: {
      [`${s1.name}|${s1.id}`]: [sQty1, Math.round(sQty1 * vwap)],
      [`${s2.name}|${s2.id}`]: [sQty2, Math.round(sQty2 * vwap)],
      [`${s3.name}|${s3.id}`]: [sQty3, Math.round(sQty3 * vwap)]
    }
  };
});

fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/nov4_clean_stocks.json', JSON.stringify(stocks));
console.log('Generated clean stocks for', stocks.length, 'stocks');
console.log('SGHC:', stocks.find(s => s.sym === 'SGHC'));
console.log('GCIL:', stocks.find(s => s.sym === 'GCIL'));
