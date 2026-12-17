const fs = require('fs');
const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

const targetTradesToday = `      if (!Object.keys(store).length || Object.values(store).every(s => !s.stocks || !s.stocks.length)) {
        try {
          const fbRes = await fetch('/trades_today.json');
          if (fbRes.ok) {
            const rawTrades = await fbRes.json();
            if (Array.isArray(rawTrades) && rawTrades.length) {
              const aggStocks = aggregate(rawTrades);
              const fbDate = rawTrades[0].businessDate || '2026-10-26';
              store[fbDate] = { rows: rawTrades.length, stocks: aggStocks };
              RAW_TRADES[fbDate] = rawTrades;
              cur = fbDate;
              refreshDates();
              render();
            }
          }
        } catch(fbErr){}
      }`;

const replaceTradesToday = `      // Strictly only show user-uploaded data - never inject sample fallback files`;

if (html.includes(targetTradesToday)) {
  html = html.replace(targetTradesToday, replaceTradesToday);
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('✓ Successfully removed trades_today.json fallback!');
} else {
  console.error('ERROR: targetTradesToday not found!');
  process.exit(1);
}
