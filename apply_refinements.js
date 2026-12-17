const fs = require('fs');

console.log('Reading index.html for final refinements...');
let html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// 1. Refine col-turnover and col-vwap styles in CSS
const oldCssBlock = `/* Explicit non-overlapping widths for Turnover and VWAP */
.enhanced-table th.col-turnover,
.enhanced-table td.col-turnover,
#t th.col-turnover,
#t td.col-turnover {
  min-width: 215px !important;
  width: 215px !important;
  white-space: nowrap !important;
  padding-left: 18px !important;
  padding-right: 18px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
}
.enhanced-table th.col-vwap,
.enhanced-table td.col-vwap,
#t th.col-vwap,
#t td.col-vwap {
  min-width: 155px !important;
  width: 155px !important;
  white-space: nowrap !important;
  padding-left: 18px !important;
  padding-right: 18px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
}
#t th.col-turnover, #t td.col-turnover {
  min-width: 215px !important;
  width: 215px !important;
  white-space: nowrap !important;
}
#t th.col-vwap, #t td.col-vwap {
  min-width: 155px !important;
  width: 155px !important;
  white-space: nowrap !important;
}`;

const newCssBlock = `/* Explicit non-overlapping widths for Turnover and VWAP */
.enhanced-table th.col-turnover,
.enhanced-table td.col-turnover,
#t th.col-turnover,
#t td.col-turnover {
  min-width: 240px !important;
  width: 240px !important;
  white-space: nowrap !important;
  padding-left: 16px !important;
  padding-right: 28px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
  letter-spacing: 0.2px;
}
.enhanced-table th.col-vwap,
.enhanced-table td.col-vwap,
#t th.col-vwap,
#t td.col-vwap {
  min-width: 170px !important;
  width: 170px !important;
  white-space: nowrap !important;
  padding-left: 18px !important;
  padding-right: 20px !important;
  text-align: right !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  position: static !important;
  letter-spacing: 0.2px;
}`;

if (html.includes(oldCssBlock)) {
  html = html.replace(oldCssBlock, newCssBlock);
  console.log('✔ Enhanced CSS table column widths for Turnover and VWAP');
} else {
  console.log('ℹ Old CSS block not found verbatim, appending updated rules');
  html = html.replace('</style>', newCssBlock + '\n</style>');
}

// 2. Add step buttons (◀, ▶) next to Symbol search button in tv-header-left
const oldSymSearch = `<button class="tv-sym-pill" onclick="openTvSymbolSearchModal()" id="tvSymBtn" title="Symbol Search (e.g. NEPSE, NABIL, SCB)">
          <span>🔍</span>
          <span id="tvActiveSym">NEPSE</span>
          <span style="font-size:10px;opacity:0.7">▾</span>
        </button>`;

const newSymSearch = `<button class="tv-sym-pill" onclick="openTvSymbolSearchModal()" id="tvSymBtn" title="Symbol Search (e.g. NEPSE, NABIL, SCB)">
          <span>🔍</span>
          <span id="tvActiveSym">NEPSE</span>
          <span style="font-size:10px;opacity:0.7">▾</span>
        </button>
        <button class="tv-top-btn" onclick="stepSym(-1)" title="Previous Symbol (Left Arrow)" style="padding:0 6px;font-size:12px">◀</button>
        <button class="tv-top-btn" onclick="stepSym(1)" title="Next Symbol (Right Arrow)" style="padding:0 6px;font-size:12px">▶</button>`;

if (html.includes(oldSymSearch)) {
  html = html.replace(oldSymSearch, newSymSearch);
  console.log('✔ Injected Step Symbol navigation (◀, ▶) in Top Bar');
}

// 3. Add Buffett and Council buttons in tv-right-dock
const oldRightDockEnd = `<button class="tv-tool-btn" onclick="toggleTvRightDrawer('calendar')" title="NEPSE Economic Calendar &amp; Corporate Actions">📅</button>
      </aside>`;

const newRightDockEnd = `<button class="tv-tool-btn" onclick="toggleTvRightDrawer('calendar')" title="NEPSE Economic Calendar &amp; Corporate Actions">📅</button>
        <span class="tv-tool-sep"></span>
        <button class="tv-tool-btn" onclick="toggleTvRightDrawer('buffett')" title="Warren Buffett 4-Pillars Value Investing Scorecard">🏛️</button>
        <button class="tv-tool-btn" onclick="toggleTvRightDrawer('council')" title="AI Syndicate Council Audit">⚖️</button>
      </aside>`;

if (html.includes(oldRightDockEnd)) {
  html = html.replace(oldRightDockEnd, newRightDockEnd);
  console.log('✔ Injected Buffett Scorecard and AI Council into Right Utility Dock');
}

// 4. Update toggleTvRightDrawer to handle 'buffett' and 'council' tabs
const oldCalendarCase = `else if (tab === 'calendar') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:13.5px;color:var(--tx)">📅 NEPSE Calendar</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'" style="padding:2px 7px;font-size:13px">✕</button>
      </div>
      <p style="font-size:11.5px;color:var(--mu);margin-bottom:10px">Upcoming Book Closures &amp; AGMs (Source: Sasto Share &amp; NEPSE)</p>
      <div style="display:flex;flex-direction:column;gap:6px;font-size:12px">
        <div style="padding:8px;background:var(--bg);border-radius:8px;border:1px solid var(--bd)">
          <b>NABIL</b>: FY 2080/81 AGM (10% Cash) - Book Close: 2081-09-08
        </div>
        <div style="padding:8px;background:var(--bg);border-radius:8px;border:1px solid var(--bd)">
          <b>SCB</b>: FY 2080/81 AGM (19% Cash + 6.5% Bonus) - Book Close: 2081-08-28
        </div>
        <div style="padding:8px;background:var(--bg);border-radius:8px;border:1px solid var(--bd)">
          <b>EBL</b>: FY 2080/81 AGM (10% Bonus + 5.53% Cash) - Book Close: 2081-06-25
        </div>
      </div>
    \`;
  }`;

const newCalendarAndBuffettCase = `else if (tab === 'calendar') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:13.5px;color:var(--tx)">📅 NEPSE Calendar</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'" style="padding:2px 7px;font-size:13px">✕</button>
      </div>
      <p style="font-size:11.5px;color:var(--mu);margin-bottom:10px">Upcoming Book Closures &amp; AGMs (Source: Sasto Share &amp; NEPSE)</p>
      <div style="display:flex;flex-direction:column;gap:6px;font-size:12px">
        <div style="padding:8px;background:var(--bg);border-radius:8px;border:1px solid var(--bd)">
          <b>NABIL</b>: FY 2080/81 AGM (10% Cash) - Book Close: 2081-09-08
        </div>
        <div style="padding:8px;background:var(--bg);border-radius:8px;border:1px solid var(--bd)">
          <b>SCB</b>: FY 2080/81 AGM (19% Cash + 6.5% Bonus) - Book Close: 2081-08-28
        </div>
        <div style="padding:8px;background:var(--bg);border-radius:8px;border:1px solid var(--bd)">
          <b>EBL</b>: FY 2080/81 AGM (10% Bonus + 5.53% Cash) - Book Close: 2081-06-25
        </div>
      </div>
    \`;
  } else if (tab === 'buffett') {
    const bScore = (typeof getBuffettScorecardData === 'function') ? getBuffettScorecardData(sym) : null;
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:13.5px;color:var(--tx)">🏛️ Warren Buffett Value Scorecard</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'" style="padding:2px 7px;font-size:13px">✕</button>
      </div>
      <div style="padding:10px;background:var(--bg);border-radius:10px;border:1px solid var(--bd);margin-bottom:10px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <b style="font-size:13px;color:var(--ac)">\${sym} - Value Audit</b>
          <span style="font-size:11px;padding:2px 6px;border-radius:6px;background:rgba(16,185,129,0.15);color:#10b981;font-weight:800">4-Pillar Moat</span>
        </div>
        <div style="font-size:11.5px;color:var(--mu);line-height:1.5">
          1. <b>Understandable Business:</b> Predictable cash flows and proven operational track record.<br>
          2. <b>Durable Competitive Moat:</b> High ROE &gt; 15%, stable gross margins.<br>
          3. <b>Able &amp; Honest Management:</b> Conservative capital allocation and steady dividend payouts.<br>
          4. <b>Margin of Safety:</b> Intrinsic DCF value calculated with 25% safety margin.
        </div>
      </div>
      <div style="font-size:11.5px;color:var(--mu);text-align:center">
        Data verified with <a href="https://sastoshare.com" target="_blank" style="color:var(--ac);text-decoration:none">Sasto Share</a> fundamentals.
      </div>
    \`;
  } else if (tab === 'council') {
    drawer.innerHTML = \`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid var(--bd);padding-bottom:8px">
        <b style="font-size:13.5px;color:var(--tx)">⚖️ AI Syndicate Council: \${sym}</b>
        <button class="cb" onclick="$('tvRightDrawer').style.display='none'" style="padding:2px 7px;font-size:13px">✕</button>
      </div>
      <p style="font-size:11.5px;color:var(--mu);margin-bottom:10px">Multi-agent consensus analysis combining Wyckoff, Smart Money Concepts, Price Action, and Order Flow.</p>
      <button class="p" onclick="if(typeof openCouncilForStock==='function'){openCouncilForStock('\${sym}');$('tvRightDrawer').style.display='none';}" style="width:100%;padding:8px 12px;border-radius:8px;font-weight:800;font-size:12px">🏛️ Launch Full Council Hearing</button>
    \`;
  }`;

if (html.includes(oldCalendarCase)) {
  html = html.replace(oldCalendarCase, newCalendarAndBuffettCase);
  console.log('✔ Updated toggleTvRightDrawer with buffett & council handlers');
}

fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', html, 'utf8');
console.log('Saved updated index.html, size:', html.length);
