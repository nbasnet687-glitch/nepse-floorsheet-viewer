/**
 * NEPSE Floorsheet & Market Data Telegram Bot (Pro Interactive Edition)
 * --------------------------------------------------------------------
 * Zero external dependencies (uses Node.js built-in fetch).
 * Features:
 *   - Native Telegram `/` command menu (`setMyCommands`)
 *   - Persistent tap-button Reply Keyboard (no typing needed on mobile)
 *   - Inline Quick-Action Buttons (`callback_query`) under every stock/market message
 *   - Direct ticker lookup: just type `NABIL` or `CIT` to get instant floorsheet + buttons
 *   - Accurate cross-checked metrics: exact % change, VWAP, Top-3 Broker Flow,
 *     Market Regime & Position-Sizing Multiplier, Warren Buffett + Jim Simons + Wall St Plans
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_CONFIG_FILE = path.join(__dirname, 'uploads', 'sync', 'telegram_bot_config.json');

const MAIN_REPLY_KEYBOARD = {
  keyboard: [
    [{ text: "🎯 Today's Picks" }, { text: '📚 Strategies' }],
    [{ text: '📊 Market & Map' }, { text: '🏦 Brokers & Flow' }],
    [{ text: '🔍 Check Stock' }, { text: '🤖 Ask AI' }]
  ],
  resize_keyboard: true,
  is_persistent: true
};

const BOT_COMMANDS = [
  { command: 'start',       description: '🏠 Open organized Main Menu & daily alerts' },
  { command: 'daily',       description: "🟢 Today's Buy & Sell Action Brief" },
  { command: 'strategies',  description: '📚 All 13 Strategies Hub (Naasa + Books)' },
  { command: 'cancan',      description: '💃 CAN CAN Demand/Supply + Chart' },
  { command: 'winner',      description: '🏆 #1 Backtest Winning Trade' },
  { command: 'market',      description: '📊 Market Summary & Breadth' },
  { command: 'heatmap',     description: '🗺️ Visual Market Heatmap PNG' },
  { command: 'sector',      description: '🧭 Sector Rotation (Lead / Improve / Lag)' },
  { command: 'top10',       description: '🏦 Top 10 Brokers Buy & Sell Report' },
  { command: 'chart',       description: '📈 Candlestick Chart (/chart NABIL)' },
  { command: 'holding',     description: '🔍 Broker Holding 1D–1Y (/holding NABIL)' },
  { command: 'ai',          description: '🤖 Ask AI anything (/ai best hydro stock)' }
];

function createTelegramBotService(deps = {}) {
  const configFile = deps.configFile || DEFAULT_CONFIG_FILE;
  const apiBase = deps.apiBase || `http://127.0.0.1:${deps.port || 3000}`;

  const state = {
    running: false,
    botUsername: null,
    botFirstName: null,
    offset: 0,
    lastError: null,
    lastPollAt: null,
    lastCommandAt: null,
    lastPushAt: null,
    commandsHandled: 0,
    abortCtrl: null,
    naasaXChatUsers: new Set()
  };

  function loadConfig() {
    const hasEnvToken = !!String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
    let cfg = {
      token: process.env.TELEGRAM_BOT_TOKEN || '',
      chatId: process.env.TELEGRAM_CHAT_ID || '',
      enabled: hasEnvToken,
      autoPushAfterMarket: true,
      watchlist: ['NABIL', 'CIT', 'SHIVM', 'HDL', 'NICA', 'HRL']
    };
    try {
      if (fs.existsSync(configFile)) {
        const saved = JSON.parse(fs.readFileSync(configFile, 'utf8'));
        cfg = Object.assign(cfg, saved || {});
      }
    } catch (e) {}
    if (!cfg.token && process.env.TELEGRAM_BOT_TOKEN) cfg.token = process.env.TELEGRAM_BOT_TOKEN;
    if (!cfg.chatId && process.env.TELEGRAM_CHAT_ID) cfg.chatId = process.env.TELEGRAM_CHAT_ID;
    if (process.env.TELEGRAM_DISABLE_POLL === '1') cfg.enabled = false;
    if (!Array.isArray(cfg.watchlist) || !cfg.watchlist.length) {
      cfg.watchlist = ['NABIL', 'CIT', 'SHIVM', 'HDL', 'NICA', 'HRL'];
    }
    return cfg;
  }

  function saveConfig(patch) {
    const cur = loadConfig();
    const next = Object.assign({}, cur, patch || {});
    fs.mkdirSync(path.dirname(configFile), { recursive: true });
    fs.writeFileSync(configFile, JSON.stringify(next, null, 2), 'utf8');
    return next;
  }

  async function tgApi(method, payload = {}, tokenOverride = '', timeoutMs = 15000) {
    const token = (tokenOverride || loadConfig().token || '').trim();
    if (!token) throw new Error('Telegram bot token not configured');
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.description || `Telegram HTTP ${r.status}`);
      return j.result;
    } finally {
      clearTimeout(tid);
    }
  }

  async function sendMessage(chatId, text, extra = {}) {
    const target = String(chatId || loadConfig().chatId || '').trim();
    if (!target) throw new Error('No Telegram chat_id configured. Send /start to your bot first.');
    const str = String(text || '');
    const chunks = [];
    for (let i = 0; i < str.length; i += 3800) chunks.push(str.slice(i, i + 3800));
    for (let idx = 0; idx < chunks.length; idx++) {
      const part = chunks[idx];
      const isLast = idx === chunks.length - 1;
      const body = Object.assign({
        chat_id: target,
        text: part,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }, isLast ? extra : {});
      try {
        await tgApi('sendMessage', body);
      } catch (e) {
        const plain = Object.assign({}, body, { text: part.replace(/<[^>]+>/g, '') });
        delete plain.parse_mode;
        await tgApi('sendMessage', plain);
      }
    }
    return true;
  }

  async function renderQuickChartPng(chartConfig, width = 960, height = 540, version = '3') {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 22000);
    try {
      const r = await fetch('https://quickchart.io/chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version,
          width,
          height,
          backgroundColor: '#0b1120',
          format: 'png',
          devicePixelRatio: 2,
          chart: chartConfig
        }),
        signal: ctrl.signal
      });
      if (!r.ok) throw new Error(`QuickChart HTTP ${r.status}`);
      const ab = await r.arrayBuffer();
      const buf = Buffer.from(ab);
      if (buf.length < 100) throw new Error('QuickChart returned empty image');
      return buf;
    } finally {
      clearTimeout(tid);
    }
  }

  async function sendPhoto(chatId, pngBuffer, filename, caption = '', extra = {}) {
    const cfg = loadConfig();
    const token = (cfg.token || '').trim();
    const target = String(chatId || cfg.chatId || '').trim();
    if (!token) throw new Error('Telegram bot token not configured');
    if (!target) throw new Error('No Telegram chat_id configured. Send /start to your bot first.');

    const cap = String(caption || '').slice(0, 990);
    const buildForm = (htmlMode) => {
      const fd = new FormData();
      fd.append('chat_id', target);
      fd.append('photo', new Blob([pngBuffer], { type: 'image/png' }), filename || 'chart.png');
      if (cap) fd.append('caption', htmlMode ? cap : cap.replace(/<[^>]+>/g, ''));
      if (htmlMode && cap) fd.append('parse_mode', 'HTML');
      if (extra && extra.reply_markup) fd.append('reply_markup', JSON.stringify(extra.reply_markup));
      return fd;
    };

    const postForm = async (htmlMode) => {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 20000);
      try {
        const r = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
          method: 'POST',
          body: buildForm(htmlMode),
          signal: ctrl.signal
        });
        const j = await r.json();
        if (!j.ok) throw new Error(j.description || `Telegram sendPhoto HTTP ${r.status}`);
        return j.result;
      } finally {
        clearTimeout(tid);
      }
    };

    try {
      return await postForm(true);
    } catch (e) {
      return await postForm(false);
    }
  }

  async function localJson(pathname, opts = {}, timeoutMs = 45000) {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(apiBase + pathname, Object.assign({ signal: ctrl.signal }, opts));
      return await r.json();
    } finally {
      clearTimeout(tid);
    }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  function stockInlineButtons(sym) {
    const s = String(sym || 'NABIL').toUpperCase();
    return {
      reply_markup: {
        inline_keyboard: [
          [
            { text: `📊 Chart ${s}`, callback_data: `chart:${s}` },
            { text: `📚 13 Strats`, callback_data: `strategies:${s}` },
            { text: `💃 CAN CAN`, callback_data: `cancan:${s}` }
          ],
          [
            { text: `👔 Buy/Sell ${s}`, callback_data: `chief:${s}` },
            { text: `🏦 Holding ${s}`, callback_data: `holding:${s}` },
            { text: `🏛️ Fund ${s}`, callback_data: `fundamental:${s}` }
          ],
          [
            { text: `🕯️ Candle ${s}`, callback_data: `candle:${s}` },
            { text: `📰 News ${s}`, callback_data: `news:${s}` },
            { text: `🏠 Menu`, callback_data: `menu:home` }
          ]
        ]
      }
    };
  }

  async function sendOrEditHub(chatId, messageId, text, inlineKeyboard) {
    const target = String(chatId || loadConfig().chatId || '').trim();
    if (!target) throw new Error('No Telegram chat_id configured. Send /start to your bot first.');
    const markup = { inline_keyboard: inlineKeyboard };
    if (messageId) {
      try {
        await tgApi('editMessageText', {
          chat_id: target,
          message_id: messageId,
          text: String(text || ''),
          parse_mode: 'HTML',
          disable_web_page_preview: true,
          reply_markup: markup
        });
        return true;
      } catch (e) {
        if (/message is not modified/i.test(String(e?.message || ''))) return true;
      }
    }
    return sendMessage(target, text, { reply_markup: markup });
  }

  function buildHubPayload(hubName = 'home') {
    const hub = String(hubName || 'home').toLowerCase().trim();
    if (hub === 'picks') {
      return {
        text: [
          `🎯 <b>Today's Picks &amp; Watchlist</b>`,
          `High-conviction daily Buy/Sell ideas, backtest winners &amp; quant scans:`
        ].join('\n'),
        inline_keyboard: [
          [
            { text: '🟢 Buy & Sell Today', callback_data: 'daily:' },
            { text: '🏆 #1 Backtest Winner', callback_data: 'winner:' }
          ],
          [
            { text: '🎯 Quant MCP Scanner', callback_data: 'scan:' },
            { text: '⭐ My Watchlist', callback_data: 'watchlist:' }
          ],
          [{ text: '🏠 Main Menu', callback_data: 'menu:home' }]
        ]
      };
    }
    if (hub === 'strategies') {
      return {
        text: [
          `📚 <b>13 Pro Strategies Hub (Naasa + Books)</b>`,
          `Grouped by trading style. Tap any strategy — or type <code>/strategies NABIL</code>:`
        ].join('\n'),
        inline_keyboard: [
          [
            { text: '⚡ All 13 Confluence', callback_data: 'strategies:all' },
            { text: '💃 CAN CAN', callback_data: 'cancan:' }
          ],
          [
            { text: '🚩 FLZ', callback_data: 'strategies:flz' },
            { text: '🔁 FTR', callback_data: 'strategies:ftr' },
            { text: '🛡️ CAPS', callback_data: 'strategies:caps' },
            { text: '🧱 Order Block', callback_data: 'strategies:ob' }
          ],
          [
            { text: '📐 Weinstein', callback_data: 'strategies:stage' },
            { text: "🏆 O'Neil", callback_data: 'strategies:oneil' },
            { text: '🧪 Wyckoff', callback_data: 'strategies:wspring' },
            { text: '✅ 9 Tests', callback_data: 'strategies:wtests' }
          ],
          [
            { text: '🕯️ VSA E/R', callback_data: 'strategies:vsa_er' },
            { text: '📊 VCP', callback_data: 'strategies:pattern' },
            { text: '📈 RS Leader', callback_data: 'strategies:rs' },
            { text: '🔥 Candles', callback_data: 'strategies:candle' }
          ],
          [{ text: '🏠 Main Menu', callback_data: 'menu:home' }]
        ]
      };
    }
    if (hub === 'market') {
      return {
        text: [
          `📊 <b>Market, Heatmap &amp; Sectors</b>`,
          `Live NEPSE breadth, visual heatmap, sector rotation &amp; data sync:`
        ].join('\n'),
        inline_keyboard: [
          [
            { text: '📊 Market Summary', callback_data: 'market:' },
            { text: '🗺️ Visual Heatmap', callback_data: 'heatmap:' }
          ],
          [
            { text: '🧭 Sector Rotation', callback_data: 'sector:' },
            { text: '📡 Live NEPSE', callback_data: 'live:' }
          ],
          [
            { text: '🔄 Sync Latest Data', callback_data: 'update:' },
            { text: '🖥️ System Status', callback_data: 'status:' }
          ],
          [{ text: '🏠 Main Menu', callback_data: 'menu:home' }]
        ]
      };
    }
    if (hub === 'brokers') {
      return {
        text: [
          `🏦 <b>Brokers &amp; Smart Money Flow</b>`,
          `Track Top 10 daily brokers &amp; ShareHub-style holding (1D–1Y).`,
          `<i>Tip: Type <code>holding NABIL</code> or <code>broker 58 1m</code></i>`
        ].join('\n'),
        inline_keyboard: [
          [{ text: '🏆 Top 10 Brokers Today', callback_data: 'top10:' }],
          [
            { text: '🏦 Holding NABIL', callback_data: 'holding:NABIL' },
            { text: '🏦 Holding SHIVM', callback_data: 'holding:SHIVM' }
          ],
          [
            { text: '👔 Broker #58', callback_data: 'broker:58' },
            { text: '👔 Broker #49', callback_data: 'broker:49' },
            { text: '👔 Broker #42', callback_data: 'broker:42' }
          ],
          [{ text: '🏠 Main Menu', callback_data: 'menu:home' }]
        ]
      };
    }
    if (hub === 'stock') {
      const cfg = loadConfig();
      const syms = (Array.isArray(cfg.watchlist) && cfg.watchlist.length ? cfg.watchlist : ['NABIL', 'CIT', 'SHIVM', 'HDL', 'NICA', 'HRL']).slice(0, 6);
      const row1 = syms.slice(0, 3).map(s => ({ text: `📈 ${String(s).toUpperCase()}`, callback_data: `stock:${String(s).toUpperCase()}` }));
      const row2 = syms.slice(3, 6).map(s => ({ text: `📈 ${String(s).toUpperCase()}`, callback_data: `stock:${String(s).toUpperCase()}` }));
      const kb = [];
      if (row1.length) kb.push(row1);
      if (row2.length) kb.push(row2);
      kb.push([
        { text: '⭐ My Watchlist', callback_data: 'watchlist:' },
        { text: '🏠 Main Menu', callback_data: 'menu:home' }
      ]);
      return {
        text: [
          `🔍 <b>Check Any NEPSE Stock</b>`,
          `Just type any ticker (e.g. <code>NABIL</code>, <code>SAHAS</code>, <code>NICA</code>) for instant price, chart, 13 strategies &amp; Buy/Sell verdict — or tap a quick ticker:`
        ].join('\n'),
        inline_keyboard: kb
      };
    }
    if (hub === 'ai') {
      return {
        text: [
          `🤖 <b>Ask NEPSE AI Assistant</b>`,
          `Start interactive Naasa X 3.0 AI chat or tap a 1-click question:`
        ].join('\n'),
        inline_keyboard: [
          [{ text: '⚡ Start Interactive AI Chat', callback_data: 'xchat:' }],
          [
            { text: '💡 Best Buy Today?', callback_data: 'xask:Which NEPSE stock is the best buy today and why?' },
            { text: '🌊 Top Hydro Stock?', callback_data: 'xask:Which hydropower stock looks strongest right now?' }
          ],
          [
            { text: '🧹 Clear AI Memory', callback_data: 'xreset:' },
            { text: '🏠 Main Menu', callback_data: 'menu:home' }
          ]
        ]
      };
    }
    return {
      text: [
        `🏠 <b>NEPSE Pro Trading Menu</b>`,
        `🔔 Daily 3:15 PM Auto-Alerts: <b>ON</b>`,
        ``,
        `Choose a category below — or just type any stock symbol (<code>NABIL</code>) or sector (<code>hydro</code>):`
      ].join('\n'),
      inline_keyboard: [
        [
          { text: "🎯 Today's Picks", callback_data: 'menu:picks' },
          { text: '📚 13 Strategies', callback_data: 'menu:strategies' }
        ],
        [
          { text: '📊 Market & Map', callback_data: 'menu:market' },
          { text: '🏦 Brokers & Flow', callback_data: 'menu:brokers' }
        ],
        [
          { text: '🔍 Check Stock', callback_data: 'menu:stock' },
          { text: '🤖 Ask AI', callback_data: 'menu:ai' }
        ]
      ]
    };
  }

  function calcAccuratePct(d) {
    if (d.pct != null && Number(d.pct) !== 0) return r2(d.pct);
    const base = Number(d.prevClose || d.open || 0);
    const ltp = Number(d.ltp || 0);
    if (base > 0 && ltp > 0) return r2(((ltp - base) / base) * 100);
    return 0;
  }

  async function buildMarketSummaryPayload() {
    const [mcpMkt, mcpScan, ver, au, live] = await Promise.all([
      localJson('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'nepse_market_summary', arguments: {} } })
      }),
      localJson('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'nepse_scan_stocks', arguments: { mode: 'all', limit: 6 } } })
      }),
      localJson('/api/chart/uploaded-version'),
      localJson('/api/floorsheet/auto-update/status'),
      localJson('/api/nepse/live').catch(() => null)
    ]);

    const mkt = JSON.parse(mcpMkt?.result?.content?.[0]?.text || '{}');
    const sc  = JSON.parse(mcpScan?.result?.content?.[0]?.text || '{}');
    const fsDate = ver.latestDate || mkt.latestSessionDate || '';
    const useLive = !!(live && live.ok && live.summary && (!fsDate || (live.tradeDate && live.tradeDate >= fsDate)));
    const st  = useLive ? live.summary : (mkt.sessionStats || {});
    const displayDate = useLive ? (live.tradeDate || fsDate) : fsDate;
    const total = Math.max(1, (st.advances || 0) + (st.declines || 0) + (st.unchanged || 0));
    const breadthPct = st.breadthPct != null ? r2(st.breadthPct) : r2(((st.advances || 0) / total) * 100);
    const regime = breadthPct >= 56
      ? '🟢 RISK-ON EXPANSION (1.0× Full Size)'
      : (breadthPct <= 36 ? '🔴 RISK-OFF DEFENSIVE (0.25× Size)' : '🟡 ROTATIONAL / CHOPPY (0.5× Half Size)');

    const liveMap = {};
    if (live && live.ok && Array.isArray(live.stocks)) {
      live.stocks.forEach(s => { liveMap[s.sym] = s; });
    }

    const buys = (sc.topBuy || []).slice(0, 4);
    const topBuysTxt = buys.map(x => {
      const lv = liveMap[x.sym];
      const ltp = lv ? lv.ltp : x.ltp;
      const pct = lv ? lv.pct : x.pct;
      const turnCr = lv ? lv.turnoverCr : x.turnoverCr;
      return `• <b>${esc(x.sym)}</b>: Rs ${ltp} (${pct >= 0 ? '+' : ''}${pct}%) | Turn ${turnCr}Cr | Flow <b>${x.top3BrokerNetFlowPct >= 0 ? '+' : ''}${x.top3BrokerNetFlowPct}%</b>`;
    }).join('\n');

    const topGainersTxt = useLive
      ? (live.topGainers || []).slice(0, 3).map(x => `• <b>${esc(x.sym)}</b>: Rs ${x.ltp} (<b>+${x.pct}%</b>) | Turn ${x.turnoverCr}Cr`).join('\n')
      : '';

    const sells = (sc.topSell || []).slice(0, 3);
    const topSellsTxt = sells.map(x => {
      const lv = liveMap[x.sym];
      const ltp = lv ? lv.ltp : x.ltp;
      const pct = lv ? lv.pct : x.pct;
      return `• <b>${esc(x.sym)}</b>: Rs ${ltp} (${pct >= 0 ? '+' : ''}${pct}%) | Z=${x.zScore}σ | Flow ${x.top3BrokerNetFlowPct}%`;
    }).join('\n');

    const text = [
      `📊 <b>NEPSE Latest Market Data</b>`,
      `🕒 ${esc(useLive ? (live.asOfDate || au.nst?.timeStr || '') : (au.nst?.timeStr || ''))} (${au.nst?.isMarketOpen ? '🟢 OPEN' : '🌙 Settled Close'})`,
      `📅 Session: <b>${esc(displayDate || 'N/A')}</b> (${ver.totalSessions || 0} synced days • ${useLive ? '⚡ Live Synced' : 'Floorsheet'})`,
      `🏛️ Regime: <b>${regime}</b>`,
      `💰 Turnover: <b>Rs ${st.totalTurnoverCr ?? 'N/A'} Cr</b> | Scrips: <b>${st.totalStocks ?? 'N/A'}</b>`,
      `📈 Adv: <b>${st.advances ?? 0}</b> (${breadthPct}%) | 📉 Dec: <b>${st.declines ?? 0}</b> | ➖ Unch: <b>${st.unchanged ?? 0}</b>`,
      topGainersTxt ? `\n🚀 <b>Top Live Gainers (${esc(displayDate)}):</b>\n${topGainersTxt}` : '',
      topBuysTxt ? `\n🟢 <b>Top Institutional Accumulation:</b>\n${topBuysTxt}` : '',
      topSellsTxt ? `\n🔴 <b>Distribution / Overextended Watch:</b>\n${topSellsTxt}` : '',
      `\n<i>Tap any stock below or type a symbol (<code>NABIL</code>) or sector (<code>hydro</code>, <code>bank</code>)</i>`
    ].filter(Boolean).join('\n');

    const pickRow = buys.slice(0, 3).map(x => ({ text: `📈 ${x.sym}`, callback_data: `stock:${x.sym}` }));
    const planRow = buys.slice(0, 3).map(x => ({ text: `🧮 Plan ${x.sym}`, callback_data: `plan:${x.sym}` }));
    const inline_keyboard = [];
    if (pickRow.length) inline_keyboard.push(pickRow);
    if (planRow.length) inline_keyboard.push(planRow);
    inline_keyboard.push([
      { text: '🧭 Sectors', callback_data: 'sector:' },
      { text: '🚨 CAN SLIM', callback_data: 'canslim:' },
      { text: '🕯️ VSA', callback_data: 'vsa:' }
    ]);
    inline_keyboard.push([
      { text: '🏦 Top 10 Brokers', callback_data: 'top10:' },
      { text: '🏦 Holding NABIL', callback_data: 'holding:NABIL' },
      { text: '🔄 Update Data', callback_data: 'update:' }
    ]);
    inline_keyboard.push([{ text: '🏠 Main Menu', callback_data: 'menu:home' }]);

    return { text, extra: { reply_markup: { inline_keyboard } } };
  }

  async function buildTop10BrokersPayload(dateParam = '') {
    const qs = /^\d{4}-\d{2}-\d{2}$/.test(String(dateParam || '').trim()) ? `?date=${encodeURIComponent(dateParam.trim())}` : '';
    const d = await localJson(`/api/broker/top10${qs}`, {}, 20000);
    if (!d || !d.ok || !Array.isArray(d.top10) || !d.top10.length) {
      return { ok: false, text: `❌ ${esc(d?.error || 'Top 10 Brokers report unavailable')}`, extra: {} };
    }

    const fmtPicks = (arr) => (arr || []).slice(0, 3).map(x => `<code>${esc(x.sym)}</code>(${x.amtCr}Cr)`).join(', ') || '-';
    const rows = d.top10.map((b, idx) => {
      const netEm = b.netCr >= 0 ? '🟢' : '🔴';
      const shortName = String(b.brokerName || '').replace(/\s*(Pvt\.?|Private|Ltd\.?|Limited|Securities|Co\.?|Company|Stock|Brokerage|House|Nepal)\s*/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 18) || `Broker #${b.brokerNo}`;
      return [
        `<b>${idx + 1}. #${esc(b.brokerNo)} ${esc(shortName)}</b> — Turn <b>${b.totalTurnoverCr}Cr</b> | ${netEm} Net <b>${b.netCr >= 0 ? '+' : ''}${b.netCr}Cr</b>`,
        `   🟢 Buy (${b.buyCr}Cr): ${fmtPicks(b.topBuys)}`,
        `   🔴 Sell (${b.sellCr}Cr): ${fmtPicks(b.topSells)}`
      ].join('\n');
    }).join('\n\n');

    const top3 = d.top10.slice(0, 3);
    const kb = {
      reply_markup: {
        inline_keyboard: [
          top3.map(b => ({ text: `🏦 Broker #${b.brokerNo}`, callback_data: `broker:${b.brokerNo}` })),
          [
            { text: '🔄 Refresh Top 10', callback_data: 'top10:' },
            { text: '🗺️ Heatmap', callback_data: 'heatmap:' },
            { text: '🧭 Sectors', callback_data: 'sector:' }
          ],
          [{ text: '🏠 Main Menu', callback_data: 'menu:home' }]
        ]
      }
    };

    const text = [
      `🏦 <b>TOP 10 BROKERS — BUY &amp; SELL REPORT</b>`,
      `📅 Session: <b>${esc(d.sessionDate)}</b> (${d.totalBrokers} active brokers)`,
      ``,
      rows,
      ``,
      `<i>Tap any broker below for their 30-day portfolio, or send <code>/broker 58</code></i>`
    ].join('\n');

    return { ok: true, text, extra: kb, sessionDate: d.sessionDate };
  }

  async function buildDailyBuySellWhyPayload() {
    const [mkt, winRes, scRes, vsaRes] = await Promise.all([
      buildMarketSummaryPayload().catch(() => null),
      localJson('/api/agent/winning-trade', {}, 45000).catch(() => null),
      localJson('/api/agent/scanner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'all', limit: 6, ai: '0' })
      }, 25000).catch(() => null),
      localJson('/api/scanner/vsa?limit=5', {}, 15000).catch(() => null)
    ]);

    const dateStr = winRes?.sessionDate || scRes?.sessionDate || new Date().toISOString().slice(0, 10);
    const buyItems = [];
    const seenBuy = new Set();

    if (winRes && winRes.ok && winRes.topPick) {
      const p = winRes.topPick, bt = p.backtest || {}, tp = p.tradePlan || {};
      seenBuy.add(p.sym);
      buyItems.push(
        `1. 🥇 <b>${esc(p.sym)}</b> — LTP Rs ${p.ltp} | Entry <b>Rs ${tp.entryPrice}</b> • T1 <b>Rs ${tp.target1}</b> • SL <b>Rs ${tp.stopLoss}</b>\n` +
        `   <i>WHY BUY:</i> #1 Backtest Winner (${esc(p.strategyName)}): <b>${bt.winRatePct}% win rate</b>, <b>${bt.netReturnPct >= 0 ? '+' : ''}${bt.netReturnPct}% net return</b> since ${esc(p.dataFetchedFrom || '2024')}, ${esc(p.liveSignal)}.`
      );
    }

    const mcpBuys = (scRes?.scanData?.topBuy || []).filter(x => !seenBuy.has(x.sym)).slice(0, 3);
    mcpBuys.forEach(x => {
      seenBuy.add(x.sym);
      const sl = r2(Number(x.ltp || 0) * 0.94);
      const t1 = r2(Number(x.ltp || 0) * 1.10);
      buyItems.push(
        `${buyItems.length + 1}. 🟢 <b>${esc(x.sym)}</b> — LTP Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) | SL Rs ${sl} • T1 Rs ${t1}\n` +
        `   <i>WHY BUY:</i> ${esc(x.signal || 'Institutional Accumulation')} — Top-3 Broker Net Flow <b>${x.top3BrokerNetFlowPct >= 0 ? '+' : ''}${x.top3BrokerNetFlowPct}%</b>, Z-Score ${x.zScore}σ, Turnover Rs ${x.turnoverCr}Cr.`
      );
    });

    const sellItems = [];
    const seenSell = new Set();
    (scRes?.scanData?.topSell || []).slice(0, 3).forEach(x => {
      seenSell.add(x.sym);
      sellItems.push(
        `${sellItems.length + 1}. 🔴 <b>${esc(x.sym)}</b> — LTP Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%)\n` +
        `   <i>WHY SELL / AVOID:</i> ${esc(x.signal || 'Overextended / Distribution')} — Z-Score <b>${x.zScore}σ</b>, Top-3 Broker Flow <b>${x.top3BrokerNetFlowPct}%</b> (institutional supply).`
      );
    });
    (vsaRes?.bearish || []).filter(x => !seenSell.has(x.sym)).slice(0, 2).forEach(x => {
      seenSell.add(x.sym);
      sellItems.push(
        `${sellItems.length + 1}. ⚠️ <b>${esc(x.sym)}</b> — LTP Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%)\n` +
        `   <i>WHY SELL / AVOID:</i> ${esc(x.signal)} — ${esc(x.explanation)}`
      );
    });

    const topBuySym = (winRes?.topPick?.sym) || (mcpBuys[0]?.sym) || 'NABIL';
    const text = [
      `📣 <b>DAILY NEPSE BUY &amp; SELL ACTION BRIEF (${esc(dateStr)})</b>`,
      ``,
      `<b>🟢 WHICH STOCKS TO BUY &amp; WHY:</b>`,
      buyItems.length ? buyItems.join('\n\n') : '<i>No high-conviction buy setups today — protect capital.</i>',
      ``,
      `<b>🔴 WHICH STOCKS TO SELL / AVOID &amp; WHY:</b>`,
      sellItems.length ? sellItems.join('\n\n') : '<i>No major distribution traps flagged today.</i>',
      winRes?.aiAgentThesis ? `\n🤖 <b>AI Agent Verdict (${esc(winRes.aiAgentModel || 'AI')}):</b>\n${esc(winRes.aiAgentThesis)}` : '',
      `\n<i>⚠️ Always use Hard Stop-Loss &amp; Quarter-Kelly sizing. Auto-delivered daily after NEPSE close.</i>`
    ].filter(Boolean).join('\n');

    const extra = {
      reply_markup: {
        inline_keyboard: [
          [
            { text: `📊 Chart ${topBuySym}`, callback_data: `chart:${topBuySym}` },
            { text: `🏦 Hold ${topBuySym}`, callback_data: `holding:${topBuySym}` },
            { text: `🏛️ Fund ${topBuySym}`, callback_data: `fundamental:${topBuySym}` }
          ],
          [
            { text: '🏆 Full Backtest', callback_data: 'winner:' },
            { text: '🏦 Top 10 Brokers', callback_data: 'top10:' },
            { text: '🗺️ Heatmap', callback_data: 'heatmap:' }
          ],
          [{ text: '🏠 Main Menu', callback_data: 'menu:home' }]
        ]
      }
    };
    return { ok: true, date: dateStr, text, extra };
  }

  async function dispatchAction(chatId, action, param = '', messageId = null) {
    state.lastCommandAt = new Date().toISOString();
    state.commandsHandled++;
    const cfg = loadConfig();
    if (!cfg.chatId) saveConfig({ chatId });

    try {
      if (action === 'menu') {
        const hub = buildHubPayload(param || 'home');
        await sendOrEditHub(chatId, messageId, hub.text, hub.inline_keyboard);
        return;
      }

      if (action === 'start' || action === 'help') {
        registerChatId(chatId);
        state.naasaXChatUsers.delete(chatId);
        await sendMessage(
          chatId,
          `✨ <b>NEPSE Pro Menu Updated</b> — tap any of the 6 buttons below or choose a hub:`,
          { reply_markup: MAIN_REPLY_KEYBOARD }
        );
        const home = buildHubPayload('home');
        await sendOrEditHub(chatId, null, home.text, home.inline_keyboard);
        return;
      }

      if (action === 'chart') {
        const parts = String(param || 'NABIL').trim().split(/\s+/);
        const sym = (parts[0] || 'NABIL').toUpperCase();
        const bars = Math.max(20, Math.min(180, parseInt(parts[1], 10) || 60));

        const [cdlRes, fundRes] = await Promise.all([
          localJson(`/api/chart/candles?symbol=${encodeURIComponent(sym)}`),
          localJson(`/api/agent/fundamental?sym=${encodeURIComponent(sym)}&ai=0`).catch(() => ({}))
        ]);
        if (!cdlRes || !cdlRes.ok || !Array.isArray(cdlRes.candles) || !cdlRes.candles.length) {
          await sendMessage(chatId, `❌ No chart candles found for <b>${esc(sym)}</b>.`);
          return;
        }

        const all = cdlRes.candles.map(x => ({
          date: String(x.time || x.date || ''),
          o: Number(x.open ?? x.o ?? 0),
          h: Number(x.high ?? x.h ?? 0),
          l: Number(x.low ?? x.l ?? 0),
          c: Number(x.close ?? x.c ?? 0),
          v: Number(x.volume ?? x.v ?? 0)
        })).filter(x => x.c > 0);
        if (!all.length) {
          await sendMessage(chatId, `❌ No valid price candles found for <b>${esc(sym)}</b>.`);
          return;
        }
        const sma20All = all.map((_, idx) => {
          if (idx < 19) return null;
          let sum = 0;
          for (let j = idx - 19; j <= idx; j++) sum += all[j].c;
          return r2(sum / 20);
        });
        const k50 = 2 / 51;
        let emaPrev = null;
        const ema50All = all.map((bar, idx) => {
          if (idx < 49) return null;
          if (emaPrev === null) {
            let sum = 0;
            for (let j = 0; j < 50; j++) sum += all[j].c;
            emaPrev = sum / 50;
          } else {
            emaPrev = bar.c * k50 + emaPrev * (1 - k50);
          }
          return r2(emaPrev);
        });

        const startIdx = Math.max(0, all.length - bars);
        const slice = all.slice(startIdx);
        const smaSlice = sma20All.slice(startIdx);
        const emaSlice = ema50All.slice(startIdx);
        const labels = slice.map(c => (c.date.length >= 10 ? c.date.slice(5) : c.date));
        const vols = slice.map(c => c.v);
        const maxVol = Math.max(1, ...vols);

        const last = slice[slice.length - 1];
        const prev = slice.length > 1 ? slice[slice.length - 2] : last;
        const pct = prev.c > 0 ? r2(((last.c - prev.c) / prev.c) * 100) : 0;
        const js = fundRes?.jimSimons || {};
        const jp = js.entryExitPlan || {};
        const entryPx = Number(jp.entryPrice || js.idealBuyPrice || 0);
        const targetPx = Number(jp.exitTarget1 || js.meanTarget || 0);
        const stopPx = Number(jp.stopLoss || js.quantStop || 0);

        const priceVals = [
          ...slice.map(c => c.l),
          ...slice.map(c => c.h),
          entryPx, targetPx, stopPx
        ].filter(v => Number.isFinite(v) && v > 0);
        const pMin = Math.min(...priceVals);
        const pMax = Math.max(...priceVals);
        const span = Math.max(1, pMax - pMin);
        const yMin = r2(Math.max(0, pMin - span * 0.30));
        const yMax = r2(pMax + span * 0.08);
        const dojiTick = Math.max(0.35, span * 0.004);

        const candleColors = slice.map(c => (c.c >= c.o ? '#22c55e' : '#ef4444'));
        const volColors = slice.map(c => (c.c >= c.o ? 'rgba(34,197,94,0.28)' : 'rgba(239,68,68,0.28)'));
        const wickWidth = slice.length > 120 ? 1.2 : 2;

        const datasets = [
          {
            type: 'bar',
            label: 'High-Low',
            data: slice.map(c => [c.l, c.h]),
            yAxisID: 'y',
            backgroundColor: candleColors,
            barThickness: wickWidth,
            grouped: false,
            order: 2
          },
          {
            type: 'bar',
            label: 'Candles',
            data: slice.map(c => {
              const lo = Math.min(c.o, c.c);
              const hi = Math.max(c.o, c.c);
              return [lo, hi === lo ? lo + dojiTick : hi];
            }),
            yAxisID: 'y',
            backgroundColor: candleColors,
            barPercentage: 0.76,
            categoryPercentage: 0.86,
            grouped: false,
            order: 1
          },
          {
            type: 'line',
            label: 'SMA 20',
            data: smaSlice,
            yAxisID: 'y',
            borderColor: '#f59e0b',
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.2,
            order: 0
          },
          {
            type: 'bar',
            label: 'Volume',
            data: vols,
            yAxisID: 'yVol',
            backgroundColor: volColors,
            barPercentage: 0.76,
            categoryPercentage: 0.86,
            grouped: false,
            order: 5
          }
        ];
        if (emaSlice.some(v => v !== null)) {
          datasets.push({
            type: 'line',
            label: 'EMA 50',
            data: emaSlice,
            yAxisID: 'y',
            borderColor: '#38bdf8',
            borderWidth: 1.6,
            pointRadius: 0,
            tension: 0.2,
            order: 0
          });
        }
        if (entryPx > 0) {
          datasets.push({
            type: 'line',
            label: `Entry ${entryPx}`,
            data: slice.map(() => entryPx),
            yAxisID: 'y',
            borderColor: '#22c55e',
            borderWidth: 1.6,
            borderDash: [6, 4],
            pointRadius: 0,
            order: 0
          });
        }
        if (targetPx > 0) {
          datasets.push({
            type: 'line',
            label: `Target ${targetPx}`,
            data: slice.map(() => targetPx),
            yAxisID: 'y',
            borderColor: '#a855f7',
            borderWidth: 1.6,
            borderDash: [4, 4],
            pointRadius: 0,
            order: 0
          });
        }
        if (stopPx > 0) {
          datasets.push({
            type: 'line',
            label: `Stop ${stopPx}`,
            data: slice.map(() => stopPx),
            yAxisID: 'y',
            borderColor: '#ef4444',
            borderWidth: 1.6,
            borderDash: [3, 3],
            pointRadius: 0,
            order: 0
          });
        }

        const chartCfg = {
          type: 'bar',
          data: { labels, datasets },
          options: {
            layout: { padding: { top: 8, right: 12, bottom: 8, left: 8 } },
            plugins: {
              title: {
                display: true,
                text: `${sym} (${slice.length}D Candlestick)  |  LTP Rs ${last.c} (${pct >= 0 ? '+' : ''}${pct}%)  |  ${last.date}`,
                color: '#f8fafc',
                font: { size: 16, weight: 'bold' }
              },
              legend: {
                labels: { color: '#cbd5e1', boxWidth: 12, font: { size: 11 } }
              }
            },
            scales: {
              x: {
                ticks: { color: '#94a3b8', maxTicksLimit: 10, maxRotation: 0 },
                grid: { color: 'rgba(148,163,184,0.08)' }
              },
              y: {
                position: 'right',
                min: yMin,
                max: yMax,
                ticks: { color: '#e2e8f0' },
                grid: { color: 'rgba(148,163,184,0.12)' }
              },
              yVol: {
                position: 'left',
                display: false,
                min: 0,
                max: Math.round(maxVol * 4.5),
                grid: { display: false }
              }
            }
          }
        };

        const caption = [
          `📊 <b>${esc(sym)} — ${slice.length}D Candlestick Chart</b> (${esc(slice[0].date)} → ${esc(last.date)})`,
          `LTP: <b>Rs ${last.c}</b> (${pct >= 0 ? '+' : ''}${pct}%) | O ${last.o} • H ${last.h} • L ${last.l}`,
          `Vol: <b>${Number(last.v || 0).toLocaleString()}</b> | SMA20: <b>Rs ${smaSlice[smaSlice.length - 1] ?? '-'}</b> | EMA50: <b>Rs ${emaSlice[emaSlice.length - 1] ?? '-'}</b>`,
          entryPx > 0 ? `🎯 Simons Plan (${esc(js.signal || 'WAIT')}): Entry <b>Rs ${entryPx}</b> • T1 <b>Rs ${targetPx}</b> • Stop <b>Rs ${stopPx}</b>` : '',
          js.rsi14 != null ? `📉 RSI(14): ${js.rsi14} | Z-Score: ${js.zScore}σ` : ''
        ].filter(Boolean).join('\n');

        const chartKb = {
          reply_markup: {
            inline_keyboard: [
              [
                { text: `📊 60D`, callback_data: `chart:${sym} 60` },
                { text: `📊 120D`, callback_data: `chart:${sym} 120` },
                { text: `📊 180D`, callback_data: `chart:${sym} 180` }
              ],
              [
                { text: `🧮 Plan ${sym}`, callback_data: `plan:${sym}` },
                { text: `🕯️ Candle ${sym}`, callback_data: `candle:${sym}` },
                { text: `🏠 Menu`, callback_data: `menu:home` }
              ]
            ]
          }
        };

        try {
          const png = await renderQuickChartPng(chartCfg, 960, 540, '3');
          await sendPhoto(chatId, png, `${sym}_${slice.length}d_candles.png`, caption, chartKb);
        } catch (imgErr) {
          await sendMessage(chatId, `${caption}\n\n<i>(Chart image renderer busy: ${esc(imgErr.message)})</i>`, chartKb);
        }
        return;
      }

      if (action === 'sector' || action === 'sectors' || action === 'rotation') {
        if (param && param.trim()) {
          action = 'sector_stocks';
        }
      }

      if (action === 'sector_stocks') {
        const q = String(param || '').trim();
        const d = await localJson(`/api/market/sector-stocks?sector=${encodeURIComponent(q)}`, {}, 15000);
        if (!d || !d.ok || !d.sector) {
          const avail = Array.isArray(d?.availableSectors) ? d.availableSectors.join(', ') : 'HydroPower, Commercial Banks, Development Banks, Finance, Microfinance, Life Insurance, Non-Life Insurance, Manufacturing, Investment, Hotels & Tourism, Trading';
          await sendMessage(chatId, `❌ Sector <b>${esc(q)}</b> not found.\n\nTry typing any sector name:\n<code>${esc(avail)}</code>`);
          return;
        }
        const s = d.sector;
        const phaseIcon = s.phase.startsWith('LEADING') ? '🟢' : (s.phase.startsWith('IMPROVING') ? '🔵' : (s.phase.startsWith('LAGGING') ? '🔴' : '🟡'));
        const list = (s.topStocks || []).slice(0, 14).map((x, idx) => {
          const em = x.pct > 0 ? '🟢' : (x.pct < 0 ? '🔴' : '⚪');
          return `${idx + 1}. ${em} <b>${esc(x.sym)}</b>: Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) | Turn <b>${x.turnoverCr}Cr</b> | Vol ${Number(x.qty || 0).toLocaleString()}`;
        }).join('\n');

        const top3 = (s.topStocks || []).slice(0, 3).map(x => x.sym);
        const kb = [];
        if (top3.length) {
          kb.push(top3.map(sym => ({ text: `🏛️ Fund ${sym}`, callback_data: `fundamental:${sym}` })));
          kb.push(top3.map(sym => ({ text: `📊 Chart ${sym}`, callback_data: `chart:${sym}` })));
        }
        kb.push([
          { text: '🧭 All Sector Rotation', callback_data: 'sector:' },
          { text: '🏠 Main Menu', callback_data: 'menu:home' }
        ]);

        await sendMessage(chatId, [
          `${phaseIcon} <b>${esc(s.sector)} — Sector Stocks &amp; Rotation</b>`,
          `📅 ${esc(d.asOfDate || d.sessionDate)} (${esc(d.dataSource || 'Daily')})`,
          `📊 Phase: <b>${esc(s.phase)}</b> | Δ<b>${s.rotationDeltaPct >= 0 ? '+' : ''}${s.rotationDeltaPct}%</b> vs 5D Avg`,
          `💰 Turnover: <b>Rs ${s.turnoverCr} Cr</b> (${s.sharePct}% share) | Avg Chg: <b>${s.avgPct >= 0 ? '+' : ''}${s.avgPct}%</b>`,
          `📈 Adv: <b>${s.adv}</b> | 📉 Dec: <b>${s.dec}</b> | Total Scrips: <b>${s.stocks}</b>`,
          ``,
          `<b>Top Active Stocks in ${esc(s.sector)}:</b>`,
          list || 'No active trades found.',
          ``,
          `<i>Tap any stock below or type a symbol like <code>${esc(top3[0] || 'NABIL')}</code></i>`
        ].join('\n'), { reply_markup: { inline_keyboard: kb } });
        return;
      }

      if (action === 'sector' || action === 'sectors' || action === 'rotation') {
        const sr = await localJson('/api/market/sector-rotation');
        if (!sr || !sr.ok || !Array.isArray(sr.sectors) || !sr.sectors.length) {
          await sendMessage(chatId, `❌ ${esc(sr?.error || 'Sector rotation data unavailable')}`);
          return;
        }
        const top = sr.sectors.slice(0, 10);
        const phaseColor = (p) => {
          if (p.startsWith('LEADING')) return '#22c55e';
          if (p.startsWith('IMPROVING')) return '#38bdf8';
          if (p.startsWith('WEAKENING')) return '#f59e0b';
          if (p.startsWith('LAGGING')) return '#ef4444';
          return '#94a3b8';
        };
        const phaseIcon = (p) => {
          if (p.startsWith('LEADING')) return '🟢';
          if (p.startsWith('IMPROVING')) return '🔵';
          if (p.startsWith('WEAKENING')) return '🟡';
          if (p.startsWith('LAGGING')) return '🔴';
          return '⚪';
        };

        const chartCfg = {
          type: 'bar',
          data: {
            labels: top.map(s => `${s.sector} (${s.rotationDeltaPct >= 0 ? '+' : ''}${s.rotationDeltaPct}%)`),
            datasets: [{
              label: 'Turnover (Rs Cr) • Green=Inflow  Blue=Improving  Amber=Weakening  Red=Outflow',
              data: top.map(s => s.turnoverCr),
              backgroundColor: top.map(s => phaseColor(s.phase)),
              borderRadius: 4,
              borderWidth: 0
            }]
          },
          options: {
            indexAxis: 'y',
            layout: { padding: { top: 8, right: 16, bottom: 8, left: 8 } },
            plugins: {
              title: {
                display: true,
                text: `NEPSE Sector Rotation (${sr.sessionDate})  |  Total Rs ${sr.totalTurnoverCr} Cr`,
                color: '#f8fafc',
                font: { size: 16, weight: 'bold' }
              },
              legend: { labels: { color: '#cbd5e1', font: { size: 11 } } }
            },
            scales: {
              x: {
                beginAtZero: true,
                ticks: { color: '#e2e8f0' },
                grid: { color: 'rgba(148,163,184,0.12)' }
              },
              y: {
                ticks: { color: '#f1f5f9', font: { size: 11, weight: 'bold' } },
                grid: { display: false }
              }
            }
          }
        };

        const fmtSecLine = (s) =>
          `• <b>${esc(s.sector)}</b>: Rs ${s.turnoverCr}Cr (${s.sharePct}%) | Δ<b>${s.rotationDeltaPct >= 0 ? '+' : ''}${s.rotationDeltaPct}%</b> | Avg ${s.avgPct >= 0 ? '+' : ''}${s.avgPct}% | Flow ${s.brokerFlowPct >= 0 ? '+' : ''}${s.brokerFlowPct}% | Leader: <code>${esc(s.leader?.sym || '-')}</code>`;

        const leading   = sr.sectors.filter(s => s.phase.startsWith('LEADING'));
        const improving = sr.sectors.filter(s => s.phase.startsWith('IMPROVING'));
        const weakening = sr.sectors.filter(s => s.phase.startsWith('WEAKENING') || s.phase === 'NEUTRAL');
        const lagging   = sr.sectors.filter(s => s.phase.startsWith('LAGGING'));

        const photoCaption = [
          `🧭 <b>NEPSE Sector Rotation Chart</b> (${esc(sr.sessionDate)})`,
          `💰 Total Turnover: <b>Rs ${sr.totalTurnoverCr} Cr</b> (vs ${sr.comparedAgainstDays}D avg)`,
          `🟢 Leading: <b>${leading.length}</b> • 🔵 Improving: <b>${improving.length}</b> • 🟡 Weakening/Neutral: <b>${weakening.length}</b> • 🔴 Lagging: <b>${lagging.length}</b>`
        ].join('\n');

        const detailReport = [
          `🧭 <b>FULL NEPSE SECTOR ROTATION BREAKDOWN (${esc(sr.sessionDate)})</b>`,
          ``,
          `🟢 <b>LEADING SECTORS (MONEY INFLOW — STRONGEST):</b>`,
          leading.length ? leading.map(fmtSecLine).join('\n') : `<i>None in strong leading inflow today.</i>`,
          ``,
          `🔵 <b>IMPROVING SECTORS (ACCUMULATING / ROTATING IN):</b>`,
          improving.length ? improving.map(fmtSecLine).join('\n') : `<i>None rotating into improving phase today.</i>`,
          ``,
          `🟡 <b>WEAKENING / NEUTRAL SECTORS (HOLD / WATCH):</b>`,
          weakening.length ? weakening.map(fmtSecLine).join('\n') : `<i>None in neutral/weakening zone.</i>`,
          ``,
          `🔴 <b>LAGGING SECTORS (MONEY OUTFLOW — AVOID CHASING):</b>`,
          lagging.length ? lagging.map(fmtSecLine).join('\n') : `<i>None in heavy lagging outflow today.</i>`,
          ``,
          `<i>Tap any top rotating-in sector leader below for Full Fundamental Analysis or Candlestick Chart:</i>`
        ].join('\n');

        const leaders = [...leading, ...improving, ...top]
          .filter(s => s.leader && s.leader.sym)
          .map(s => s.leader.sym)
          .filter((v, i, arr) => arr.indexOf(v) === i)
          .slice(0, 3);

        const inline_keyboard = [];
        if (leaders.length) {
          inline_keyboard.push(leaders.map(sym => ({ text: `🏛️ Fund ${sym}`, callback_data: `fundamental:${sym}` })));
          inline_keyboard.push(leaders.map(sym => ({ text: `📊 Chart ${sym}`, callback_data: `chart:${sym}` })));
        }
        inline_keyboard.push([
          { text: '📊 Market Summary', callback_data: 'market:' },
          { text: '⚡ Live NEPSE', callback_data: 'live:' }
        ]);
        const sectorKb = { reply_markup: { inline_keyboard } };

        try {
          const png = await renderQuickChartPng(chartCfg, 960, 540, '3');
          await sendPhoto(chatId, png, `nepse_sector_rotation_${sr.sessionDate}.png`, photoCaption);
        } catch (imgErr) {}
        await sendMessage(chatId, detailReport, sectorKb);
        return;
      }

      if (action === 'top10' || action === 'topbrokers') {
        const rep = await buildTop10BrokersPayload(param);
        await sendMessage(chatId, rep.text, rep.extra);
        return;
      }

      if (action === 'holding' || action === 'holdings') {
        const parts = String(param || 'NABIL').trim().split(/\s+/);
        const sym = (parts[0] || 'NABIL').toUpperCase();
        const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
        let qs = `sym=${encodeURIComponent(sym)}`;
        if (isDate(parts[1])) {
          qs += `&from=${encodeURIComponent(parts[1])}`;
          if (isDate(parts[2])) qs += `&to=${encodeURIComponent(parts[2])}`;
        } else {
          qs += `&days=${encodeURIComponent(parts[1] || '30d')}`;
        }
        const d = await localJson(`/api/broker/holding?${qs}`, {}, 20000);
        if (!d || !d.ok) {
          await sendMessage(chatId, `❌ ${esc(d?.error || `No broker holding data for ${sym}`)}`);
          return;
        }
        const acc = (d.topAccumulators || []).slice(0, 8);
        const dist = (d.topDistributors || []).slice(0, 6);
        const sm = d.summary || {};

        const chartItems = [...acc.slice(0, 6), ...dist.slice(0, 6)];
        const chartCfg = {
          type: 'bar',
          data: {
            labels: chartItems.map(b => `#${b.brokerNo} ${String(b.brokerName || '').slice(0, 16)}`),
            datasets: [{
              label: 'Net Holding Qty (Green = Accumulating, Red = Distributing)',
              data: chartItems.map(b => b.netQty),
              backgroundColor: chartItems.map(b => (b.netQty >= 0 ? '#22c55e' : '#ef4444')),
              borderRadius: 4
            }]
          },
          options: {
            indexAxis: 'y',
            layout: { padding: { top: 8, right: 16, bottom: 8, left: 8 } },
            plugins: {
              title: {
                display: true,
                text: `${sym} Broker Holding [${d.periodLabel || d.sessionsScanned + 'D'}] (${d.fromDate} → ${d.toDate}) | LTP Rs ${d.ltp}`,
                color: '#f8fafc',
                font: { size: 14, weight: 'bold' }
              },
              legend: { labels: { color: '#cbd5e1', font: { size: 11 } } }
            },
            scales: {
              x: { ticks: { color: '#e2e8f0' }, grid: { color: 'rgba(148,163,184,0.14)' } },
              y: { ticks: { color: '#f1f5f9', font: { size: 11, weight: 'bold' } }, grid: { display: false } }
            }
          }
        };

        const accLines = acc.map((b, i) =>
          `${i + 1}. 🟢 <b>#${esc(b.brokerNo)}</b> (${esc(String(b.brokerName || '').slice(0, 20))}): Net <b>+${b.netQty.toLocaleString()}</b> sh | Avg Rs ${b.buyAvg} | Val <b>${b.holdingValueCr}Cr</b> | P&amp;L ${b.unrealizedPnlPct >= 0 ? '+' : ''}${b.unrealizedPnlPct}%`
        ).join('\n');
        const distLines = dist.map((b, i) =>
          `${i + 1}. 🔴 <b>#${esc(b.brokerNo)}</b> (${esc(String(b.brokerName || '').slice(0, 20))}): Net <b>${b.netQty.toLocaleString()}</b> sh | SellAvg Rs ${b.sellAvg} | Val ${b.holdingValueCr}Cr`
        ).join('\n');

        const detailMsg = [
          `🏦 <b>${esc(sym)} — ShareHub Broker Holding [${esc(d.periodLabel || '')}]</b>`,
          `📅 Window: <b>${d.sessionsScanned} sessions</b> (${esc(d.fromDate)} → ${esc(d.toDate)}) | LTP: <b>Rs ${d.ltp}</b>`,
          `⚖️ Verdict: <b>${esc(sm.verdict || '')}</b> (Top-5 Ratio: ${sm.concentrationRatio}x)`,
          `📦 Total Traded: <b>${Number(sm.totalTradedQty || 0).toLocaleString()}</b> sh (Rs ${sm.totalTradedCr} Cr • ${sm.uniqueBrokers} brokers)`,
          ``,
          `<b>🟢 Top Net Accumulating Brokers (Holding Long):</b>`,
          accLines || 'None',
          ``,
          `<b>🔴 Top Net Distributing Brokers (Selling Down):</b>`,
          distLines || 'None',
          ``,
          `<i>Custom Date: <code>/holding ${esc(sym)} ${esc(d.fromDate)} ${esc(d.toDate)}</code></i>`
        ].join('\n');

        const topB = acc[0]?.brokerNo || '58';
        const holdKb = {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '1D', callback_data: `holding:${sym} 1d` },
                { text: '7D', callback_data: `holding:${sym} 7d` },
                { text: '15D', callback_data: `holding:${sym} 15d` },
                { text: '30D', callback_data: `holding:${sym} 30d` },
                { text: '1M', callback_data: `holding:${sym} 1m` }
              ],
              [
                { text: '3M', callback_data: `holding:${sym} 3m` },
                { text: '6M', callback_data: `holding:${sym} 6m` },
                { text: '1Y', callback_data: `holding:${sym} 1y` },
                { text: 'All', callback_data: `holding:${sym} all` }
              ],
              [
                { text: `🏦 Broker #${topB}`, callback_data: `broker:${topB}` },
                { text: `📊 Chart ${sym}`, callback_data: `chart:${sym}` },
                { text: `🏛️ Fund ${sym}`, callback_data: `fundamental:${sym}` }
              ]
            ]
          }
        };

        try {
          const png = await renderQuickChartPng(chartCfg, 960, 520, '3');
          await sendPhoto(chatId, png, `${sym}_broker_holding.png`, `🏦 <b>${esc(sym)} Broker Holding [${esc(d.periodLabel || '')}]</b> (${esc(sm.verdict || '')})`);
        } catch (imgErr) {}
        await sendMessage(chatId, detailMsg, holdKb);
        return;
      }

      if (action === 'broker') {
        const parts = String(param || '58').trim().split(/\s+/);
        const bNo = parts[0].replace(/^#/, '');
        const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
        let qs = `broker=${encodeURIComponent(bNo)}`;
        if (isDate(parts[1])) {
          qs += `&from=${encodeURIComponent(parts[1])}`;
          if (isDate(parts[2])) qs += `&to=${encodeURIComponent(parts[2])}`;
        } else {
          qs += `&days=${encodeURIComponent(parts[1] || '30d')}`;
        }
        const d = await localJson(`/api/broker/holding?${qs}`, {}, 20000);
        if (!d || !d.ok) {
          await sendMessage(chatId, `❌ ${esc(d?.error || `No holdings found for Broker #${bNo}`)}`);
          return;
        }
        const holds = (d.topHoldings || []).slice(0, 10).map((x, i) =>
          `${i + 1}. 🟢 <b>${esc(x.sym)}</b>: Net <b>+${x.netQty.toLocaleString()}</b> sh | Avg Rs ${x.buyAvg} (LTP ${x.ltp}) | Val <b>${x.holdingValueCr}Cr</b> | P&amp;L ${x.unrealizedPnlPct >= 0 ? '+' : ''}${x.unrealizedPnlPct}%`
        ).join('\n');
        const solds = (d.topSold || []).slice(0, 5).map((x, i) =>
          `${i + 1}. 🔴 <b>${esc(x.sym)}</b>: Net <b>${x.netQty.toLocaleString()}</b> sh | SellAvg Rs ${x.sellAvg} | Val ${x.holdingValueCr}Cr`
        ).join('\n');
        const top3 = (d.topHoldings || []).slice(0, 3).map(x => x.sym);
        const kb = [
          [
            { text: '1D', callback_data: `broker:${bNo} 1d` },
            { text: '7D', callback_data: `broker:${bNo} 7d` },
            { text: '15D', callback_data: `broker:${bNo} 15d` },
            { text: '1M', callback_data: `broker:${bNo} 1m` },
            { text: '3M', callback_data: `broker:${bNo} 3m` },
            { text: '1Y', callback_data: `broker:${bNo} 1y` }
          ]
        ];
        if (top3.length) {
          kb.push(top3.map(s => ({ text: `🏦 Hold ${s}`, callback_data: `holding:${s}` })));
        }
        await sendMessage(chatId, [
          `🏦 <b>Broker #${esc(d.brokerNo)} — ${esc(d.brokerName)} [${esc(d.periodLabel || '')}]</b>`,
          `📅 ${d.sessionsScanned} sessions (${esc(d.fromDate)} → ${esc(d.toDate)})`,
          `💰 Buy: Rs ${d.totalBuyCr} Cr | Sell: Rs ${d.totalSellCr} Cr | Net Flow: <b>${d.netFlowCr >= 0 ? '+' : ''}${d.netFlowCr} Cr</b>`,
          ``,
          `<b>🟢 Top Accumulated Stock Holdings:</b>`,
          holds || 'None',
          solds ? `\n<b>🔴 Top Distributed / Sold Stocks:</b>\n${solds}` : '',
          `\n<i>Custom Date: <code>/broker ${esc(bNo)} ${esc(d.fromDate)} ${esc(d.toDate)}</code></i>`
        ].filter(Boolean).join('\n'), { reply_markup: { inline_keyboard: kb } });
        return;
      }

      if (action === 'chief' || action === 'analyst') {
        const sym = String(param || 'NABIL').trim();
        const d = await localJson(`/api/chief-analyst?sym=${encodeURIComponent(sym)}`, {}, 25000);
        if (!d || !d.ok) {
          await sendMessage(chatId, `❌ ${esc(d?.error || `Chief Analyst audit failed for ${sym}`)}`);
          return;
        }
        const bp = d.buyExecutionPlan || {};
        const sp = d.sellProfitPlaybook || {};
        const gateLines = (d.gates || []).map(g => `${g.pass ? '✅' : '❌'} <b>G${g.id} ${esc(g.name)}:</b> ${esc(g.detail)}`).join('\n');
        await sendMessage(chatId, [
          `👔 <b>WALL ST CHIEF ANALYST — 7-GATE PROTOCOL (${esc(d.sym)})</b>`,
          `🏢 ${esc(d.companyName)} | LTP: <b>Rs ${d.ltp}</b> (${d.pct >= 0 ? '+' : ''}${d.pct}%)`,
          `⚖️ Order: <b>${esc(d.executiveOrder)}</b> (<b>${d.passedCount}/${d.totalGates} Gates Passed</b>)`,
          ``,
          `<b>📋 7 Institutional Gates:</b>`,
          gateLines,
          ``,
          `<b>🟢 BUY &amp; POSITION SIZING (Rs ${(bp.capitalBasisRs || 500000).toLocaleString()} Capital, 1% Risk × ${bp.regimeMultiplier}x):</b>`,
          `• Buy Zone: <b>${esc(bp.entryZone)}</b> | Hard Stop: <b>Rs ${bp.hardStopLoss}</b> | Break-Even: Rs ${bp.feeBreakEven}`,
          `• Exact Size: <b>${Number(bp.recommendedShares || 0).toLocaleString()} shares</b> (Cost Rs ${Number(bp.positionValueRs || 0).toLocaleString()} • Max Risk Rs ${Number(bp.maxRiskRs || 0).toLocaleString()})`,
          ``,
          `<b>🔴 3-STAGE SELL &amp; PROFIT-LOCK PLAYBOOK:</b>`,
          `1️⃣ ${esc(sp.stage1_ScaleOut50Pct)}`,
          `2️⃣ ${esc(sp.stage2_TrailRunner50Pct)}`,
          `3️⃣ ${esc(sp.stage3_EmergencySell)}`
        ].join('\n'), stockInlineButtons(d.sym));
        return;
      }

      if (action === 'daily' || action === 'brief') {
        await sendMessage(chatId, `📣 <i>Preparing today's Buy &amp; Why / Sell &amp; Why NEPSE Brief…</i>`);
        const rep = await buildDailyBuySellWhyPayload();
        await sendMessage(chatId, rep.text, rep.extra);
        return;
      }

      if (action === 'winner' || action === 'trade' || action === 'win') {
        const force = String(param || '').toLowerCase().includes('force') || String(param || '').toLowerCase().includes('fresh');
        tgApi('sendChatAction', { chat_id: chatId, action: 'upload_photo' }, '', 4000).catch(() => {});
        await sendMessage(chatId, `🧬 <i>Backtest AI Agent is trading in 2024–2026 history across top liquid NEPSE stocks (64 strategy backtests with 0.85% NEPSE fees)…</i>`);
        const d = await localJson(`/api/agent/winning-trade${force ? '?force=1' : ''}`, {}, 45000);
        if (!d || !d.ok || !d.topPick) {
          await sendMessage(chatId, `❌ ${esc(d?.error || 'Could not find a backtested winning trade right now.')}`);
          return;
        }
        const p = d.topPick;
        const bt = p.backtest || {};
        const oos = p.oosValidation || {};
        const tp = p.tradePlan || {};

        // Send 60D Candlestick Chart PNG of the #1 Backtested Winning Stock with Entry / T1 / Stop plotted!
        try {
          const cdlRes = await localJson(`/api/chart/candles?symbol=${encodeURIComponent(p.sym)}`, {}, 15000);
          if (cdlRes && cdlRes.ok && Array.isArray(cdlRes.candles) && cdlRes.candles.length > 5) {
            const all = cdlRes.candles.map(x => ({
              date: String(x.time || x.date || ''),
              o: Number(x.open ?? x.o ?? 0),
              h: Number(x.high ?? x.h ?? 0),
              l: Number(x.low ?? x.l ?? 0),
              c: Number(x.close ?? x.c ?? 0),
              v: Number(x.volume ?? x.v ?? 0)
            })).filter(x => x.c > 0);
            const sma20All = all.map((_, idx) => idx < 19 ? null : r2(all.slice(idx - 19, idx + 1).reduce((s, b) => s + b.c, 0) / 20));
            const sl = all.slice(-60);
            const sm = sma20All.slice(-60);
            const pVals = [...sl.map(c => c.l), ...sl.map(c => c.h), tp.entryPrice, tp.target1, tp.stopLoss].filter(v => v > 0);
            const pMin = Math.min(...pVals), pMax = Math.max(...pVals), span = Math.max(1, pMax - pMin);
            const maxV = Math.max(1, ...sl.map(c => c.v));
            const colors = sl.map(c => (c.c >= c.o ? '#22c55e' : '#ef4444'));
            const volColors = sl.map(c => (c.c >= c.o ? 'rgba(34,197,94,0.28)' : 'rgba(239,68,68,0.28)'));
            const tick = Math.max(0.35, span * 0.004);
            const chartCfg = {
              type: 'bar',
              data: {
                labels: sl.map(c => c.date.slice(5)),
                datasets: [
                  { type: 'bar', label: 'High-Low', data: sl.map(c => [c.l, c.h]), yAxisID: 'y', backgroundColor: colors, barThickness: 2, grouped: false, order: 2 },
                  { type: 'bar', label: 'Candles', data: sl.map(c => { const lo = Math.min(c.o, c.c), hi = Math.max(c.o, c.c); return [lo, hi === lo ? lo + tick : hi]; }), yAxisID: 'y', backgroundColor: colors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 1 },
                  { type: 'line', label: 'SMA 20', data: sm, yAxisID: 'y', borderColor: '#f59e0b', borderWidth: 2, pointRadius: 0, tension: 0.2, order: 0 },
                  { type: 'bar', label: 'Volume', data: sl.map(c => c.v), yAxisID: 'yVol', backgroundColor: volColors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 5 },
                  { type: 'line', label: `Entry ${tp.entryPrice}`, data: sl.map(() => tp.entryPrice), yAxisID: 'y', borderColor: '#22c55e', borderWidth: 1.6, borderDash: [6, 4], pointRadius: 0, order: 0 },
                  { type: 'line', label: `T1 ${tp.target1}`, data: sl.map(() => tp.target1), yAxisID: 'y', borderColor: '#a855f7', borderWidth: 1.6, borderDash: [4, 4], pointRadius: 0, order: 0 },
                  { type: 'line', label: `Stop ${tp.stopLoss}`, data: sl.map(() => tp.stopLoss), yAxisID: 'y', borderColor: '#ef4444', borderWidth: 1.6, borderDash: [3, 3], pointRadius: 0, order: 0 }
                ]
              },
              options: {
                layout: { padding: { top: 8, right: 12, bottom: 8, left: 8 } },
                plugins: {
                  title: { display: true, text: `🏆 #1 Backtest Winner: ${p.sym} | ${p.strategyName} | Win ${bt.winRatePct}% | Net ${bt.netReturnPct >= 0 ? '+' : ''}${bt.netReturnPct}%`, color: '#f8fafc', font: { size: 13.5, weight: 'bold' } },
                  legend: { labels: { color: '#cbd5e1', boxWidth: 12, font: { size: 11 } } }
                },
                scales: {
                  x: { ticks: { color: '#94a3b8', maxTicksLimit: 10, maxRotation: 0 }, grid: { color: 'rgba(148,163,184,0.08)' } },
                  y: { position: 'right', min: r2(Math.max(0, pMin - span * 0.30)), max: r2(pMax + span * 0.08), ticks: { color: '#e2e8f0' }, grid: { color: 'rgba(148,163,184,0.12)' } },
                  yVol: { position: 'left', display: false, min: 0, max: Math.round(maxV * 4.5), grid: { display: false } }
                }
              }
            };
            const png = await renderQuickChartPng(chartCfg, 960, 540, '3');
            await sendPhoto(chatId, png, `winner_${p.sym}.png`, `🏆 <b>#1 Backtest Winning Pick: ${esc(p.sym)}</b> (${esc(p.strategyName)})\nEntry <b>Rs ${tp.entryPrice}</b> • T1 <b>Rs ${tp.target1}</b> • Stop <b>Rs ${tp.stopLoss}</b>`);
          }
        } catch (imgErr) {}

        const runners = (d.runnerUps || []).slice(0, 3).map((x, i) =>
          `${i + 2}. <b>${esc(x.sym)}</b> (${esc(x.strategyName)}) — Win <b>${x.backtest.winRatePct}%</b> | Net <b>${x.backtest.netReturnPct >= 0 ? '+' : ''}${x.backtest.netReturnPct}%</b> | Entry Rs ${x.tradePlan.entryPrice} → T1 Rs ${x.tradePlan.target1} | ${esc(x.liveSignal)}`
        ).join('\n');

        const fsBt = p.floorsheetWindowBacktest || {};
        await sendMessage(chatId, [
          `🏆 <b>AI BACKTEST WINNING STRATEGY AGENT (${esc(d.sessionDate)})</b>`,
          `📅 System Data Fetched From: <b>${esc(p.dataFetchedFrom || d.systemSyncedFrom)} → ${esc(p.date)}</b> (${p.totalBarsFetched || 0} bars • ${d.totalBacktestsRun} backtests • 0.85% NEPSE fees)`,
          ``,
          `🥇 <b>#1 TOP STOCK TO TRADE: ${esc(p.sym)}</b> (${esc(p.name)})`,
          `⚡ Signal: <b>${esc(p.liveSignal)}</b> | Strategy: <b>${esc(p.strategyName)}</b>`,
          `💰 Entry: <b>Rs ${tp.entryPrice}</b> | 🎯 T1: <b>Rs ${tp.target1}</b> (${tp.riskReward}R) | T2: <b>Rs ${tp.target2}</b>`,
          `🛑 Hard Stop-Loss: <b>Rs ${tp.stopLoss}</b> | Fee Break-Even: Rs ${tp.feeBreakEven}`,
          `⚖️ Quarter-Kelly Position Size: <b>${tp.positionSizePct}%</b> of capital | Broker Flow: ${p.brokerFlowPct >= 0 ? '+' : ''}${p.brokerFlowPct}%`,
          ``,
          `<b>📊 Verified Backtest Proof From First Fetched Date:</b>`,
          `• Full History (${esc(p.backtestRange)}): <b>${bt.trades}</b> trades • Win <b>${bt.winRatePct}%</b> • Net <b>${bt.netReturnPct >= 0 ? '+' : ''}${bt.netReturnPct}%</b> • PF ${bt.profitFactor} • Sharpe ${bt.sharpe} • MaxDD ${bt.maxDrawdownPct}%`,
          `• Synced Floorsheet Window (${esc(p.floorsheetWindowRange || '')}): <b>${fsBt.trades || 0}</b> trades • Win <b>${fsBt.winRatePct ?? 0}%</b> • Net <b>${(fsBt.netReturnPct ?? 0) >= 0 ? '+' : ''}${fsBt.netReturnPct ?? 0}%</b>`,
          `• Unseen 30% OOS Validation: Win <b>${oos.winRatePct}%</b> • Return <b>${oos.netReturnPct >= 0 ? '+' : ''}${oos.netReturnPct}%</b>`,
          d.aiAgentThesis ? `\n🤖 <b>AI Agent Verdict (${esc(d.aiAgentModel || 'AI')}):</b>\n${esc(d.aiAgentThesis)}` : '',
          runners ? `\n<b>🥈 Runner-Up Backtest Winners:</b>\n${runners}` : '',
          `\n<i>⚠️ Always respect the Hard Stop-Loss — backtests measure historical edge, not guaranteed profit.</i>`
        ].filter(Boolean).join('\n'), {
          reply_markup: {
            inline_keyboard: [
              [
                { text: `📊 Chart ${p.sym}`, callback_data: `chart:${p.sym}` },
                { text: `🏦 Hold ${p.sym}`, callback_data: `holding:${p.sym}` },
                { text: `🏛️ Fund ${p.sym}`, callback_data: `fundamental:${p.sym}` }
              ],
              [
                { text: '🔄 Re-Run Fresh Backtests', callback_data: 'winner:force' },
                { text: '⚡ Ask X AI', callback_data: `xask:Analyze ${p.sym} with Naasa X AI` }
              ]
            ]
          }
        });
        return;
      }

      if (action === 'heatmap') {
        tgApi('sendChatAction', { chat_id: chatId, action: 'upload_photo' }, '', 4000).catch(() => {});
        const filterRaw = String(param || '').trim().toLowerCase();
        const hm = await localJson('/api/naasa-x/heatmap', {}, 15000);
        if (!hm || !hm.ok || !Array.isArray(hm.sectors) || !hm.sectors.length) {
          await sendMessage(chatId, `❌ ${esc(hm?.error || 'Heatmap data unavailable')}`);
          return;
        }
        let chosenSectors = hm.sectors.slice(0, 8);
        let perSec = 4;
        let titleScope = 'All Sectors';
        if (filterRaw && filterRaw !== 'all') {
          const matched = hm.sectors.filter(s => s.sector.toLowerCase().includes(filterRaw));
          if (matched.length) {
            chosenSectors = matched.slice(0, 2);
            perSec = 12;
            titleScope = matched[0].sector;
          }
        }
        const items = [];
        const meta = {};
        for (const sec of chosenSectors) {
          for (const st of (sec.stocks || []).slice(0, perSec)) {
            items.push({ g: sec.sector, s: st.sym, v: Math.max(0.3, st.turnoverCr) });
            meta[st.sym] = { p: st.pct, v: st.turnoverCr, ltp: st.ltp };
          }
        }
        const titleText = `NEPSE Naasa X Heatmap — ${titleScope} (${hm.sessionDate}) | Rs ${hm.totalTurnoverCr} Cr`;
        const chartJs = `(function(){
          var M = ${JSON.stringify(meta)};
          return {
            type: 'treemap',
            data: {
              datasets: [{
                label: 'NEPSE',
                tree: ${JSON.stringify(items)},
                key: 'v',
                groups: ['g', 's'],
                spacing: 1.5,
                borderWidth: 1.5,
                borderColor: '#0b1120',
                backgroundColor: function(ctx) {
                  if (!ctx.raw || ctx.raw.l === 0) return '#0f172a';
                  var it = M[ctx.raw.g];
                  if (!it) return '#334155';
                  var p = it.p || 0;
                  if (p >= 4) return '#065f46';
                  if (p >= 1.5) return '#047857';
                  if (p > 0.05) return '#10b981';
                  if (p <= -4) return '#7f1d1d';
                  if (p <= -1.5) return '#b91c1c';
                  if (p < -0.05) return '#ef4444';
                  return '#334155';
                },
                captions: { display: true, color: '#e2e8f0', font: { size: 11, weight: 'bold' }, padding: 4 },
                labels: {
                  display: true,
                  color: '#ffffff',
                  font: { size: 11, weight: 'bold' },
                  formatter: function(ctx) {
                    if (!ctx.raw || ctx.raw.l === 0) return '';
                    var sym = ctx.raw.g;
                    var it = M[sym];
                    if (!it) return sym || '';
                    return [sym, (it.p >= 0 ? '+' : '') + it.p + '%', it.v + 'Cr'];
                  }
                }
              }]
            },
            options: {
              layout: { padding: 10 },
              plugins: {
                title: { display: true, text: ${JSON.stringify(titleText)}, color: '#f8fafc', font: { size: 14, weight: 'bold' } },
                legend: { display: false }
              }
            }
          };
        })()`;

        const secSummary = chosenSectors.slice(0, 6).map(s => {
          const em = s.avgPct > 0.05 ? '🟢' : (s.avgPct < -0.05 ? '🔴' : '⚪');
          return `${em} <b>${esc(s.sector)}</b>: Rs ${s.totalTurnoverCr}Cr (${s.avgPct >= 0 ? '+' : ''}${s.avgPct}%)`;
        }).join('\n');

        const caption = [
          `🗺️ <b>NEPSE Naasa X Market Heatmap — ${esc(titleScope)}</b>`,
          `📅 ${esc(hm.sessionDate)} • Total: <b>Rs ${hm.totalTurnoverCr} Cr</b>`,
          ``,
          secSummary,
          `\n<i>Filter any sector: <code>/heatmap hydro</code> • <code>/heatmap bank</code></i>`
        ].join('\n');

        const hmKb = {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '🗺️ All', callback_data: 'heatmap:all' },
                { text: '🏦 Banks', callback_data: 'heatmap:commercial' },
                { text: '⚡ Hydro', callback_data: 'heatmap:hydro' },
                { text: '💰 Finance', callback_data: 'heatmap:finance' }
              ],
              [
                { text: '🧭 Sector Rotation', callback_data: 'sector:' },
                { text: '⚡ Ask X AI', callback_data: 'xchat:' }
              ]
            ]
          }
        };

        try {
          const png = await renderQuickChartPng(chartJs, 960, 580, '3');
          await sendPhoto(chatId, png, `nepse_naasa_x_heatmap.png`, caption, hmKb);
        } catch (imgErr) {
          await sendMessage(chatId, `${caption}\n\n<i>(Heatmap renderer busy: ${esc(imgErr.message)})</i>`, hmKb);
        }
        return;
      }

      if (action === 'xchat') {
        if (param === 'off') {
          state.naasaXChatUsers.delete(chatId);
          await sendMessage(chatId, `🚪 <b>Exited Naasa X AI Chat Mode.</b> Back to normal Telegram commands.`, { reply_markup: MAIN_REPLY_KEYBOARD });
          return;
        }
        state.naasaXChatUsers.add(chatId);
        await sendMessage(chatId, [
          `⚡ <b>Naasa X 3.0 AI Chat Mode ACTIVATED!</b>`,
          `Now just type any question directly and I will answer using live <b>Naasa X Radar (Supertrend, MACD, Bollinger, RSI, Broker Flow) + NepSphere</b>!`,
          ``,
          `<b>Try asking:</b>`,
          `• <code>Should I buy NABIL today?</code>`,
          `• <code>Compare NHPC and CKHL</code>`,
          `• <code>What are the top NepSphere movers today?</code>`,
          `• <code>What is Supertrend saying about SHIVM?</code>`,
          ``,
          `<i>Tap below or send <code>/exit</code> anytime to leave chat mode.</i>`
        ].join('\n'), {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '⚡ Ask: Should I buy NABIL?', callback_data: 'xask:Should I buy NABIL today?' },
                { text: '🌐 Top NepSphere Movers', callback_data: 'xask:What are the top NepSphere movers today?' }
              ],
              [
                { text: '🧹 Clear X AI Memory', callback_data: 'xreset:' },
                { text: '🚪 Exit X AI Mode', callback_data: 'xchat:off' }
              ],
              [{ text: '🏠 Main Menu', callback_data: 'menu:home' }]
            ]
          }
        });
        return;
      }

      if (action === 'exit') {
        state.naasaXChatUsers.delete(chatId);
        await sendMessage(chatId, `🚪 <b>Exited Naasa X AI Chat Mode.</b>`, { reply_markup: MAIN_REPLY_KEYBOARD });
        return;
      }

      if (action === 'xreset') {
        await localJson('/api/naasa-x/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clearHistory: true, sessionId: `tg_${chatId}` })
        }, 10000);
        await sendMessage(chatId, `🧹 <b>Naasa X AI conversation memory cleared.</b> Ask me anything!`);
        return;
      }

      if (action === 'xask') {
        const q = String(param || '').trim();
        if (!q) return dispatchAction(chatId, 'xchat', '');
        await sendMessage(chatId, `⚡ <i>Ask X AI is analyzing live NEPSE data…</i>`);
        const d = await localJson('/api/naasa-x/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: q, sessionId: `tg_${chatId}` })
        }, 65000);
        const syms = Array.isArray(d?.symbolsAnalyzed) ? d.symbolsAnalyzed : [];
        const kb = [];
        if (syms.length) {
          kb.push(syms.slice(0, 2).map(s => ({ text: `📊 Chart ${s}`, callback_data: `chart:${s}` })));
          kb.push(syms.slice(0, 2).map(s => ({ text: `🏦 Hold ${s}`, callback_data: `holding:${s}` })));
        }
        kb.push([
          { text: '🧹 Clear Memory', callback_data: 'xreset:' },
          { text: '🚪 Exit X AI Mode', callback_data: 'xchat:off' }
        ]);
        await sendMessage(chatId, `⚡ <b>Naasa X 3.0 AI (${esc(d?.model || 'Ask X AI')}):</b>\n\n${esc(d?.answer || d?.error || 'No reply')}`, { reply_markup: { inline_keyboard: kb } });
        return;
      }

      if (action === 'naasax' || action === 'xai') {
        const trimmed = String(param || '').trim();
        if (!trimmed) return dispatchAction(chatId, 'xchat', '');
        if (trimmed.includes(' ')) return dispatchAction(chatId, 'xask', trimmed);
        const sym = trimmed.toUpperCase();
        const d = await localJson(`/api/naasa-x/analyze?sym=${encodeURIComponent(sym)}`, {}, 20000);
        if (!d || !d.ok) {
          return dispatchAction(chatId, 'xask', trimmed);
        }
        const r = d.radar || {};
        const tp = d.tradePlan || {};
        const sc = d.subScores || {};
        const baseBtns = stockInlineButtons(sym).reply_markup.inline_keyboard;
        baseBtns.push([{ text: `⚡ Chat with Naasa X AI about ${sym}`, callback_data: `xask:Give me a detailed Naasa X AI buy/sell plan for ${sym}` }]);
        await sendMessage(chatId, [
          `⚡ <b>NAASA X 3.0 AI RADAR — ${esc(d.sym)}</b>`,
          `🏢 ${esc(d.companyName)} | LTP: <b>Rs ${d.ltp}</b> (${d.pct >= 0 ? '+' : ''}${d.pct}%)`,
          `${d.verdictBadge} <b>Score: ${d.naasaXScore}/100 — ${esc(d.verdict)}</b>`,
          `📊 Sub-Scores: Tech <b>${sc.technical}</b> • Flow <b>${sc.brokerFlow}</b> • Fund <b>${sc.fundamental}</b>`,
          ``,
          `<b>🛰️ Multi-Indicator Radar:</b>`,
          `• Supertrend(10,3): <b>${esc(r.supertrend?.trend)}</b> @ Rs ${r.supertrend?.value}${r.supertrend?.flipped ? ' 🔥 FLIP' : ''}`,
          `• MACD(12,26,9): <b>${esc(r.macd?.trend)}</b> (${r.macd?.histogram >= 0 ? '+' : ''}${r.macd?.histogram}) | RSI(14): <b>${r.rsi14}</b>`,
          `• Bollinger(20,2): <b>${esc(r.bollinger?.state)}</b> (Rs ${r.bollinger?.lower} – ${r.bollinger?.upper})`,
          `• EMA20/50: Rs ${r.ema20} / ${r.ema50} | RVol: <b>${r.rvol}x</b> | Broker Flow: <b>${r.brokerFlowPct >= 0 ? '+' : ''}${r.brokerFlowPct}%</b>`,
          ``,
          `<b>🎯 Trade Plan:</b> Entry <b>Rs ${tp.entry}</b> | Stop <b>Rs ${tp.stopLoss}</b> | T1 <b>Rs ${tp.target1}</b> (${tp.riskReward}R) | T2 Rs ${tp.target2}`,
          ``,
          `💬 <b>Ask X AI Brief:</b>\n<i>${esc(d.askXSummary)}</i>`
        ].join('\n'), { reply_markup: { inline_keyboard: baseBtns } });
        return;
      }

      if (action === 'strategies' || action === 'flz' || action === 'ftr' || action === 'caps' || action === 'ob' || action === 'vcp' || action === 'rs' || action === 'wyckoff' || action === 'stage' || action === 'oneil') {
        const knownStrats = new Set(['all', 'cancan', 'flz', 'ftr', 'caps', 'ob', 'vsa_er', 'pattern', 'rs', 'candle', 'stage', 'oneil', 'wspring', 'wtests']);
        const STRAT_ALIAS = { vcp: 'pattern', wyckoff: 'wspring', spring: 'wspring', weinstein: 'stage', canslim: 'oneil', '9tests': 'wtests', tests: 'wtests' };
        const rawP = String(param || '').trim();
        let stratFilter = knownStrats.has(action) ? action : (STRAT_ALIAS[action] || 'all');
        let symQuery = '';
        if (rawP) {
          const pLow = rawP.toLowerCase();
          if (knownStrats.has(pLow)) stratFilter = pLow;
          else if (STRAT_ALIAS[pLow]) stratFilter = STRAT_ALIAS[pLow];
          else symQuery = rawP;
        }
        const qs = symQuery
          ? `?sym=${encodeURIComponent(symQuery)}`
          : `?strategy=${encodeURIComponent(stratFilter)}&limit=8`;
        const d = await localJson(`/api/scanner/naasa-strategies${qs}`, {}, 45000);
        if (!d || !d.ok) {
          await sendMessage(chatId, `❌ ${esc(d?.error || 'Naasa PDF Strategies scanner unavailable')}`);
          return;
        }
        const bull = d.bullish || [];
        const bear = d.bearish || [];
        if (!bull.length && !bear.length) {
          await sendMessage(chatId, `📚 <b>All 13 Strategies (Naasa + Books) (${esc(d.sessionDate)})</b>\nNo active setups triggered for filter <b>${esc(symQuery || stratFilter.toUpperCase())}</b> right now.`, {
            reply_markup: { inline_keyboard: [[{ text: '📚 Strategies Hub', callback_data: 'menu:strategies' }, { text: '🏠 Main Menu', callback_data: 'menu:home' }]] }
          });
          return;
        }
        const topPick = bull[0] || bear[0];
        // Render 90D Candlestick Chart PNG for the #1 Multi-Strategy Confluence Pick
        try {
          const cdlRes = await localJson(`/api/chart/candles?symbol=${encodeURIComponent(topPick.sym)}`, {}, 15000);
          if (cdlRes && cdlRes.ok && Array.isArray(cdlRes.candles) && cdlRes.candles.length > 10) {
            const all = cdlRes.candles.map(x => ({
              date: String(x.time || x.date || ''),
              o: Number(x.open ?? x.o ?? 0),
              h: Number(x.high ?? x.h ?? 0),
              l: Number(x.low ?? x.l ?? 0),
              c: Number(x.close ?? x.c ?? 0),
              v: Number(x.volume ?? x.v ?? 0)
            })).filter(x => x.c > 0);
            const sl = all.slice(-80);
            const tp = topPick.tradePlan || {};
            const extraLvls = [tp.entryPrice, tp.stopLoss, tp.target].filter(v => Number(v) > 0);
            const pVals = [...sl.map(c => c.l), ...sl.map(c => c.h), ...extraLvls].filter(v => v > 0);
            const pMin = Math.min(...pVals), pMax = Math.max(...pVals), span = Math.max(1, pMax - pMin);
            const maxV = Math.max(1, ...sl.map(c => c.v));
            const colors = sl.map(c => (c.c >= c.o ? '#22c55e' : '#ef4444'));
            const volColors = sl.map(c => (c.c >= c.o ? 'rgba(34,197,94,0.28)' : 'rgba(239,68,68,0.28)'));
            const tick = Math.max(0.35, span * 0.004);
            const datasets = [
              { type: 'bar', label: 'High-Low', data: sl.map(c => [c.l, c.h]), yAxisID: 'y', backgroundColor: colors, barThickness: 2, grouped: false, order: 2 },
              { type: 'bar', label: 'Candles', data: sl.map(c => { const lo = Math.min(c.o, c.c), hi = Math.max(c.o, c.c); return [lo, hi === lo ? lo + tick : hi]; }), yAxisID: 'y', backgroundColor: colors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 1 },
              { type: 'bar', label: 'Volume', data: sl.map(c => c.v), yAxisID: 'yVol', backgroundColor: volColors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 5 }
            ];
            if (tp.entryPrice) datasets.push({ type: 'line', label: `Entry ${tp.entryPrice}`, data: sl.map(() => tp.entryPrice), yAxisID: 'y', borderColor: '#22c55e', borderWidth: 1.6, borderDash: [6, 3], pointRadius: 0, order: 0 });
            if (tp.stopLoss) datasets.push({ type: 'line', label: `Stop ${tp.stopLoss}`, data: sl.map(() => tp.stopLoss), yAxisID: 'y', borderColor: '#ef4444', borderWidth: 1.6, borderDash: [3, 3], pointRadius: 0, order: 0 });
            if (tp.target) datasets.push({ type: 'line', label: `Target ${tp.target}`, data: sl.map(() => tp.target), yAxisID: 'y', borderColor: '#a855f7', borderWidth: 1.6, borderDash: [5, 3], pointRadius: 0, order: 0 });
            const chartCfg = {
              type: 'bar',
              data: { labels: sl.map(c => c.date.slice(5)), datasets },
              options: {
                layout: { padding: { top: 8, right: 12, bottom: 8, left: 8 } },
                plugins: {
                  title: { display: true, text: `NAASA PDF #1: ${topPick.sym} (${topPick.masterScore}/100, ${topPick.confluenceCount}x Confluence) | ${topPick.primaryStrategy}`, color: '#f8fafc', font: { size: 14, weight: 'bold' } },
                  legend: { labels: { color: '#cbd5e1', boxWidth: 12, font: { size: 11 } } }
                },
                scales: {
                  x: { ticks: { color: '#94a3b8', maxTicksLimit: 10, maxRotation: 0 }, grid: { color: 'rgba(148,163,184,0.08)' } },
                  y: { position: 'right', min: r2(Math.max(0, pMin - span * 0.28)), max: r2(pMax + span * 0.08), ticks: { color: '#e2e8f0' }, grid: { color: 'rgba(148,163,184,0.12)' } },
                  yVol: { position: 'left', display: false, min: 0, max: Math.round(maxV * 4.5), grid: { display: false } }
                }
              }
            };
            const png = await renderQuickChartPng(chartCfg, 960, 540, '3');
            await sendPhoto(chatId, png, `naasa_strat_${topPick.sym}.png`, `📚 <b>#1 Naasa PDF Confluence — ${esc(topPick.sym)}</b> (${topPick.masterScore}/100 • ${topPick.confluenceCount} strategies aligned)\n<b>${esc(topPick.primaryStrategy)}</b> | Entry Rs ${tp.entryPrice || topPick.ltp}${tp.stopLoss ? ` • SL Rs ${tp.stopLoss}` : ''}${tp.target ? ` • Target Rs ${tp.target}` : ''}`);
          }
        } catch (imgErr) {}

        const fmtList = (arr, icon) => arr.slice(0, 5).map((x, i) => {
          const tags = x.strategies.map(s => s.name).join(' + ');
          const tp = x.tradePlan || {};
          return `${i + 1}. ${icon} <b>${esc(x.sym)}</b> (<b>${x.masterScore}/100</b> • ${x.confluenceCount}x Confluence) — Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) | Flow ${x.brokerFlowPct >= 0 ? '+' : ''}${x.brokerFlowPct}%\n` +
            `   • Strategies: <i>${esc(tags)}</i>\n` +
            (x.riskPlan && x.riskPlan.shares ? `   • Size (1% risk, Rs 5L): <b>${x.riskPlan.shares} sh</b> (max loss Rs ${x.riskPlan.maxLossRs})\n` : '') +
            `   • Plan: Entry <b>Rs ${tp.entryPrice || x.ltp}</b>${tp.stopLoss ? ` • SL <b>Rs ${tp.stopLoss}</b>` : ''}${tp.target ? ` • Target <b>Rs ${tp.target}</b>` : ''}${tp.riskReward ? ` (R:R ${tp.riskReward}x)` : ''}`;
        }).join('\n\n');

        const countsSummary = Object.entries(d.strategyCounts || {})
          .filter(([, cnt]) => cnt > 0)
          .map(([k, cnt]) => `${k.toUpperCase()}:${cnt}`)
          .join(' • ');

        const top3 = [...bull, ...bear].slice(0, 3).map(x => x.sym);
        await sendMessage(chatId, [
          `📚 <b>ALL 13 STRATEGIES (NAASA + WYCKOFF + O'NEIL + WEINSTEIN) (${esc(d.sessionDate)})</b>`,
          `Filter: <b>${esc(symQuery ? symQuery.toUpperCase() : stratFilter.toUpperCase())}</b> • Scanned <b>${d.scannedCount}</b> stocks • 20D Benchmark: ${d.benchmarkPct20d >= 0 ? '+' : ''}${d.benchmarkPct20d}%`,
          countsSummary ? `📊 Active Triggers: <code>${esc(countsSummary)}</code>` : '',
          d.wyckoffBarometer ? `🧪 Wyckoff Market Barometer: <b>${d.wyckoffBarometer.pctAboveSMA20}%</b> above SMA20 • ${d.wyckoffBarometer.pctAboveSMA50}% above SMA50 → <b>${esc(d.wyckoffBarometer.reading)}</b>` : '',
          bull.length ? `\n<b>🟢 TOP BUY CONFLUENCE SETUPS (${d.bullishCount}):</b>\n${fmtList(bull, '🟢')}` : '',
          bear.length ? `\n<b>🔴 TOP SELL / AVOID WARNINGS (${d.bearishCount}):</b>\n${fmtList(bear, '🔴')}` : '',
          `\n<i>Filter by strategy: <code>/flz</code> • <code>/ftr</code> • <code>/caps</code> • <code>/ob</code> • <code>/vcp</code> • <code>/rs</code> • <code>/cancan</code> • or <code>/strategies NABIL</code></i>`
        ].filter(Boolean).join('\n'), {
          reply_markup: {
            inline_keyboard: [
              top3.map(s => ({ text: `📊 Chart ${s}`, callback_data: `chart:${s}` })),
              [{ text: '💃 CAN CAN', callback_data: 'cancan:' }, { text: '🚩 FLZ', callback_data: 'strategies:flz' }, { text: '🔁 FTR', callback_data: 'strategies:ftr' }],
              [{ text: '🧱 Order Block', callback_data: 'strategies:ob' }, { text: '📐 VCP', callback_data: 'strategies:pattern' }, { text: '📈 RS Leader', callback_data: 'strategies:rs' }],
              [{ text: '📐 Weinstein Stage', callback_data: 'strategies:stage' }, { text: "🏆 O'Neil Base", callback_data: 'strategies:oneil' }, { text: '🧪 Wyckoff', callback_data: 'strategies:wspring' }, { text: '✅ 9 Tests', callback_data: 'strategies:wtests' }],
              [{ text: '📚 Strategies Hub', callback_data: 'menu:strategies' }, { text: '🏠 Main Menu', callback_data: 'menu:home' }]
            ]
          }
        });
        return;
      }

      if (action === 'cancan') {
        const symQuery = String(param || '').trim();
        const qs = symQuery ? `?sym=${encodeURIComponent(symQuery)}` : '?limit=10';
        const d = await localJson(`/api/scanner/cancan${qs}`, {}, 45000);
        if (!d || !d.ok) {
          await sendMessage(chatId, `❌ ${esc(d?.error || 'Naasa CAN CAN scanner unavailable')}`);
          return;
        }
        const bull = d.bullish || [];
        const bear = d.bearish || [];
        if (!bull.length && !bear.length) {
          const scope = d.sym ? `for <b>${esc(d.sym)}</b>` : `across top ${d.scannedCount || 30} liquid NEPSE stocks`;
          await sendMessage(chatId, `💃 <b>Naasa Workshop CAN CAN Scanner (${esc(d.sessionDate)})</b>\nNo active Fresh Demand / Supply + Compression CAN CAN setup detected ${scope} right now.\n<i>Try another ticker like <code>/cancan NABIL</code> or run <code>/canslim</code>.</i>`);
          return;
        }
        const topPick = bull[0] || bear[0];
        // Render 90D Candlestick Chart PNG with Demand/Supply Zone + Stop + Target
        try {
          const cdlRes = await localJson(`/api/chart/candles?symbol=${encodeURIComponent(topPick.sym)}`, {}, 15000);
          if (cdlRes && cdlRes.ok && Array.isArray(cdlRes.candles) && cdlRes.candles.length > 10) {
            const all = cdlRes.candles.map(x => ({
              date: String(x.time || x.date || ''),
              o: Number(x.open ?? x.o ?? 0),
              h: Number(x.high ?? x.h ?? 0),
              l: Number(x.low ?? x.l ?? 0),
              c: Number(x.close ?? x.c ?? 0),
              v: Number(x.volume ?? x.v ?? 0)
            })).filter(x => x.c > 0);
            const sl = all.slice(-90);
            const isBull = topPick.type === 'BULLISH_CANCAN';
            const zoneProx = isBull ? topPick.demandZone.proximal : topPick.supplyZone.proximal;
            const zoneDist = isBull ? topPick.demandZone.distal : topPick.supplyZone.distal;
            const extraLevels = isBull
              ? [zoneProx, zoneDist, topPick.resistanceBroken, topPick.tradePlan.targetSupply, topPick.tradePlan.stopLoss]
              : [zoneProx, zoneDist, topPick.demandBroken];
            const pVals = [...sl.map(c => c.l), ...sl.map(c => c.h), ...extraLevels].filter(v => v > 0);
            const pMin = Math.min(...pVals), pMax = Math.max(...pVals), span = Math.max(1, pMax - pMin);
            const maxV = Math.max(1, ...sl.map(c => c.v));
            const colors = sl.map(c => (c.c >= c.o ? '#22c55e' : '#ef4444'));
            const volColors = sl.map(c => (c.c >= c.o ? 'rgba(34,197,94,0.28)' : 'rgba(239,68,68,0.28)'));
            const tick = Math.max(0.35, span * 0.004);
            const datasets = [
              { type: 'bar', label: 'High-Low', data: sl.map(c => [c.l, c.h]), yAxisID: 'y', backgroundColor: colors, barThickness: 2, grouped: false, order: 2 },
              { type: 'bar', label: 'Candles', data: sl.map(c => { const lo = Math.min(c.o, c.c), hi = Math.max(c.o, c.c); return [lo, hi === lo ? lo + tick : hi]; }), yAxisID: 'y', backgroundColor: colors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 1 },
              { type: 'bar', label: 'Volume', data: sl.map(c => c.v), yAxisID: 'yVol', backgroundColor: volColors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 5 }
            ];
            if (isBull) {
              datasets.push(
                { type: 'line', label: `Demand Proximal ${zoneProx}`, data: sl.map(() => zoneProx), yAxisID: 'y', borderColor: '#22c55e', borderWidth: 1.8, borderDash: [6, 3], pointRadius: 0, order: 0 },
                { type: 'line', label: `Stop (Distal) ${topPick.tradePlan.stopLoss}`, data: sl.map(() => topPick.tradePlan.stopLoss), yAxisID: 'y', borderColor: '#ef4444', borderWidth: 1.8, borderDash: [3, 3], pointRadius: 0, order: 0 },
                { type: 'line', label: `Broken Supply ${topPick.resistanceBroken}`, data: sl.map(() => topPick.resistanceBroken), yAxisID: 'y', borderColor: '#f59e0b', borderWidth: 1.4, borderDash: [4, 4], pointRadius: 0, order: 0 },
                { type: 'line', label: `Target Supply ${topPick.tradePlan.targetSupply}`, data: sl.map(() => topPick.tradePlan.targetSupply), yAxisID: 'y', borderColor: '#a855f7', borderWidth: 1.8, borderDash: [5, 3], pointRadius: 0, order: 0 }
              );
            } else {
              datasets.push(
                { type: 'line', label: `Supply Proximal ${zoneProx}`, data: sl.map(() => zoneProx), yAxisID: 'y', borderColor: '#ef4444', borderWidth: 1.8, borderDash: [6, 3], pointRadius: 0, order: 0 },
                { type: 'line', label: `Supply Distal ${zoneDist}`, data: sl.map(() => zoneDist), yAxisID: 'y', borderColor: '#f97316', borderWidth: 1.6, borderDash: [3, 3], pointRadius: 0, order: 0 },
                { type: 'line', label: `Broken Demand ${topPick.demandBroken}`, data: sl.map(() => topPick.demandBroken), yAxisID: 'y', borderColor: '#38bdf8', borderWidth: 1.4, borderDash: [4, 4], pointRadius: 0, order: 0 }
              );
            }
            const chartCfg = {
              type: 'bar',
              data: { labels: sl.map(c => c.date.slice(5)), datasets },
              options: {
                layout: { padding: { top: 8, right: 12, bottom: 8, left: 8 } },
                plugins: {
                  title: { display: true, text: `NAASA CAN CAN: ${topPick.sym} (${topPick.score}/100) | LTP Rs ${topPick.ltp} (${topPick.bias})`, color: '#f8fafc', font: { size: 15, weight: 'bold' } },
                  legend: { labels: { color: '#cbd5e1', boxWidth: 12, font: { size: 11 } } }
                },
                scales: {
                  x: { ticks: { color: '#94a3b8', maxTicksLimit: 10, maxRotation: 0 }, grid: { color: 'rgba(148,163,184,0.08)' } },
                  y: { position: 'right', min: r2(Math.max(0, pMin - span * 0.28)), max: r2(pMax + span * 0.08), ticks: { color: '#e2e8f0' }, grid: { color: 'rgba(148,163,184,0.12)' } },
                  yVol: { position: 'left', display: false, min: 0, max: Math.round(maxV * 4.5), grid: { display: false } }
                }
              }
            };
            const png = await renderQuickChartPng(chartCfg, 960, 540, '3');
            const cap = isBull
              ? `💃 <b>#1 Bullish CAN CAN — ${esc(topPick.sym)}</b> (${topPick.score}/100)\nDemand Zone: <b>Rs ${topPick.demandZone.distal}–${topPick.demandZone.proximal}</b> • Stop <b>Rs ${topPick.tradePlan.stopLoss}</b> • Target <b>Rs ${topPick.tradePlan.targetSupply}</b> (R:R <b>${topPick.tradePlan.riskReward}x</b>)`
              : `🔴 <b>Bearish CAN CAN Supply — ${esc(topPick.sym)}</b> (${topPick.score}/100)\nSupply Zone: <b>Rs ${topPick.supplyZone.proximal}–${topPick.supplyZone.distal}</b> • Rejection / Sell Risk`;
            await sendPhoto(chatId, png, `cancan_${topPick.sym}.png`, cap);
          }
        } catch (imgErr) {}

        const bullLines = bull.slice(0, 5).map((x, i) =>
          `${i + 1}. 🟢 <b>${esc(x.sym)}</b> (<b>${x.score}/100</b>) — Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) | Flow ${x.brokerFlowPct >= 0 ? '+' : ''}${x.brokerFlowPct}%\n` +
          `   • Demand Zone: <b>Rs ${x.demandZone.distal}–${x.demandZone.proximal}</b> | Broke Supply Rs ${x.resistanceBroken}\n` +
          `   • Departure: <b>+${x.departure.gainPct}%</b> (${x.departure.bars}D) → Arrival: ${x.arrival.bars}D ${x.arrival.isCompressed ? '✅ Compressed (CP)' : 'Retrace'}${x.arrival.volCompressed ? ' + Vol Dry-Up' : ''}\n` +
          `   • Plan: Entry <b>Rs ${x.tradePlan.entryPrice}</b> • SL <b>Rs ${x.tradePlan.stopLoss}</b> • Target <b>Rs ${x.tradePlan.targetSupply}</b> (R:R <b>${x.tradePlan.riskReward}x</b>)`
        ).join('\n\n');

        const bearLines = bear.slice(0, 4).map((x, i) =>
          `${i + 1}. 🔴 <b>${esc(x.sym)}</b> (<b>${x.score}/100</b>) — Rs ${x.ltp} | Supply Zone <b>Rs ${x.supplyZone.proximal}–${x.supplyZone.distal}</b> (Broke Demand Rs ${x.demandBroken})`
        ).join('\n');

        const top3 = [...bull, ...bear].slice(0, 3).map(x => x.sym);
        await sendMessage(chatId, [
          `💃 <b>NAASA WORKSHOP CAN CAN SCANNER (${esc(d.sessionDate)})</b>`,
          `📊 <i>${esc(d.dataSourcesUsed || 'Supply/Demand + Strong Departure + Compressed Arrival (FTB)')}</i>`,
          `Scanned <b>${d.scannedCount}</b> stocks • 🟢 <b>${d.bullishCount}</b> Bullish Demand • 🔴 <b>${d.bearishCount}</b> Bearish Supply`,
          bullLines ? `\n<b>🟢 BULLISH CAN CAN (Fresh Demand — BUY):</b>\n${bullLines}` : '',
          bearLines ? `\n<b>🔴 BEARISH CAN CAN (Supply Zone — SELL / AVOID):</b>\n${bearLines}` : '',
          `\n<i>Check any stock directly: <code>/cancan NABIL</code></i>`
        ].filter(Boolean).join('\n'), {
          reply_markup: {
            inline_keyboard: [
              top3.map(s => ({ text: `📊 Chart ${s}`, callback_data: `chart:${s}` })),
              top3.map(s => ({ text: `🏦 Hold ${s}`, callback_data: `holding:${s}` })),
              [{ text: '🚨 CAN SLIM', callback_data: 'canslim:' }, { text: '🕯️ VSA Scan', callback_data: 'vsa:' }, { text: '🏠 Menu', callback_data: 'menu:home' }]
            ]
          }
        });
        return;
      }

      if (action === 'canslim') {
        const d = await localJson('/api/scanner/canslim?limit=10', {}, 15000);
        if (!d || !d.ok) {
          await sendMessage(chatId, `❌ ${esc(d?.error || 'CAN SLIM scanner unavailable')}`);
          return;
        }
        if (!d.signals || !d.signals.length) {
          await sendMessage(chatId, `⚡ <b>CAN SLIM Scanner (${esc(d.sessionDate)})</b>\nNo institutional Pocket Pivot / Breakout setups triggered today. I will alert you automatically when one triggers!`);
          return;
        }
        const topPick = d.signals[0];
        // Render and send the Candlestick Chart PNG of the #1 CAN SLIM stock right away!
        try {
          const cdlRes = await localJson(`/api/chart/candles?symbol=${encodeURIComponent(topPick.sym)}`, {}, 15000);
          if (cdlRes && cdlRes.ok && Array.isArray(cdlRes.candles) && cdlRes.candles.length > 5) {
            const all = cdlRes.candles.map(x => ({
              date: String(x.time || x.date || ''),
              o: Number(x.open ?? x.o ?? 0),
              h: Number(x.high ?? x.h ?? 0),
              l: Number(x.low ?? x.l ?? 0),
              c: Number(x.close ?? x.c ?? 0),
              v: Number(x.volume ?? x.v ?? 0)
            })).filter(x => x.c > 0);
            const sma20All = all.map((_, idx) => idx < 19 ? null : r2(all.slice(idx - 19, idx + 1).reduce((s, b) => s + b.c, 0) / 20));
            const sl = all.slice(-60);
            const sm = sma20All.slice(-60);
            const pVals = [...sl.map(c => c.l), ...sl.map(c => c.h), topPick.entryPrice, topPick.target1, topPick.stopLoss].filter(v => v > 0);
            const pMin = Math.min(...pVals), pMax = Math.max(...pVals), span = Math.max(1, pMax - pMin);
            const maxV = Math.max(1, ...sl.map(c => c.v));
            const colors = sl.map(c => (c.c >= c.o ? '#22c55e' : '#ef4444'));
            const volColors = sl.map(c => (c.c >= c.o ? 'rgba(34,197,94,0.28)' : 'rgba(239,68,68,0.28)'));
            const tick = Math.max(0.35, span * 0.004);
            const chartCfg = {
              type: 'bar',
              data: {
                labels: sl.map(c => c.date.slice(5)),
                datasets: [
                  { type: 'bar', label: 'High-Low', data: sl.map(c => [c.l, c.h]), yAxisID: 'y', backgroundColor: colors, barThickness: 2, grouped: false, order: 2 },
                  { type: 'bar', label: 'Candles', data: sl.map(c => { const lo = Math.min(c.o, c.c), hi = Math.max(c.o, c.c); return [lo, hi === lo ? lo + tick : hi]; }), yAxisID: 'y', backgroundColor: colors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 1 },
                  { type: 'line', label: 'SMA 20', data: sm, yAxisID: 'y', borderColor: '#f59e0b', borderWidth: 2, pointRadius: 0, tension: 0.2, order: 0 },
                  { type: 'bar', label: 'Volume', data: sl.map(c => c.v), yAxisID: 'yVol', backgroundColor: volColors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 5 },
                  { type: 'line', label: `Entry ${topPick.entryPrice}`, data: sl.map(() => topPick.entryPrice), yAxisID: 'y', borderColor: '#22c55e', borderWidth: 1.6, borderDash: [6, 4], pointRadius: 0, order: 0 },
                  { type: 'line', label: `T1 ${topPick.target1}`, data: sl.map(() => topPick.target1), yAxisID: 'y', borderColor: '#a855f7', borderWidth: 1.6, borderDash: [4, 4], pointRadius: 0, order: 0 },
                  { type: 'line', label: `Stop ${topPick.stopLoss}`, data: sl.map(() => topPick.stopLoss), yAxisID: 'y', borderColor: '#ef4444', borderWidth: 1.6, borderDash: [3, 3], pointRadius: 0, order: 0 }
                ]
              },
              options: {
                layout: { padding: { top: 8, right: 12, bottom: 8, left: 8 } },
                plugins: {
                  title: { display: true, text: `CAN SLIM #1: ${topPick.sym} (${topPick.score}/100) | LTP Rs ${topPick.ltp} (+${topPick.pct}%) | Vol ${topPick.rvol}x`, color: '#f8fafc', font: { size: 15, weight: 'bold' } },
                  legend: { labels: { color: '#cbd5e1', boxWidth: 12, font: { size: 11 } } }
                },
                scales: {
                  x: { ticks: { color: '#94a3b8', maxTicksLimit: 10, maxRotation: 0 }, grid: { color: 'rgba(148,163,184,0.08)' } },
                  y: { position: 'right', min: r2(Math.max(0, pMin - span * 0.30)), max: r2(pMax + span * 0.08), ticks: { color: '#e2e8f0' }, grid: { color: 'rgba(148,163,184,0.12)' } },
                  yVol: { position: 'left', display: false, min: 0, max: Math.round(maxV * 4.5), grid: { display: false } }
                }
              }
            };
            const png = await renderQuickChartPng(chartCfg, 960, 540, '3');
            await sendPhoto(chatId, png, `canslim_${topPick.sym}.png`, `🚨 <b>#1 CAN SLIM Chart — ${esc(topPick.sym)}</b> (${topPick.score}/100)\n${esc(topPick.setup)} | Entry <b>Rs ${topPick.entryPrice}</b> • T1 <b>Rs ${topPick.target1}</b> • SL <b>Rs ${topPick.stopLoss}</b>`);
          }
        } catch (imgErr) {}

        const lines = d.signals.slice(0, 6).map((x, i) => {
          const cl = x.canslimChecklist || {};
          return `${i + 1}. ⚡ <b>${esc(x.sym)}</b> (<b>${x.score}/100</b>) — Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) | Vol <b>${x.rvol}x</b> | Flow ${x.brokerFlowPct >= 0 ? '+' : ''}${x.brokerFlowPct}% | AccRatio ${x.brokerAccRatio || '-'}x\n` +
            `   • C/A: ${esc(cl.C_Earnings || '-')} | ${esc(cl.A_AnnualGrowth || '-')}\n` +
            `   • N/L: ${esc(cl.N_NewHigh || '-')} | ${esc(cl.L_LeaderSector || '-')}\n` +
            `   • Plan: Entry <b>Rs ${x.entryPrice}</b> → T1 <b>Rs ${x.target1}</b> • T2 Rs ${x.target2} • SL <b>Rs ${x.stopLoss}</b>`;
        }).join('\n\n');
        const top3 = d.signals.slice(0, 3).map(x => x.sym);
        await sendMessage(chatId, [
          `🚨 <b>FULL-DATA 7-LETTER CAN SLIM (${esc(d.sessionDate)})</b>`,
          `📊 <i>${esc(d.dataSourcesUsed || 'All Synced Floorsheets + Live NEPSE + Sector + Fundamentals')}</i>`,
          `🏛️ Market (M): <b>${esc(d.marketRegime || '')}</b> (${d.marketBreadthPct ?? 50}% Adv) • Found <b>${d.count}</b> setups`,
          ``,
          lines
        ].join('\n'), {
          reply_markup: {
            inline_keyboard: [
              top3.map(s => ({ text: `📊 Chart ${s}`, callback_data: `chart:${s}` })),
              top3.map(s => ({ text: `🏦 Hold ${s}`, callback_data: `holding:${s}` })),
              [{ text: '🕯️ VSA Scan', callback_data: 'vsa:' }, { text: '🧭 Sectors', callback_data: 'sector:' }]
            ]
          }
        });
        return;
      }

      if (action === 'vsa') {
        const sym = String(param || '').trim().toUpperCase().split(/\s+/)[0];
        const qs = sym ? `?sym=${encodeURIComponent(sym)}` : '?limit=8';
        const d = await localJson(`/api/scanner/vsa${qs}`, {}, 15000);
        if (!d || !d.ok) {
          await sendMessage(chatId, `❌ ${esc(d?.error || 'VSA scanner unavailable')}`);
          return;
        }
        const bull = d.bullish || [];
        const bear = d.bearish || [];
        const topVsa = bull[0] || bear[0];
        if (!topVsa) {
          await sendMessage(chatId, `🕯️ <b>VSA Scanner (${esc(d.sessionDate)})</b>\nNo strong Volume Spread Analysis signals found${sym ? ' for ' + esc(sym) : ' today'}.`);
          return;
        }

        // Send Candlestick + Volume Chart PNG for the #1 VSA signal (or requested stock)
        try {
          const cdlRes = await localJson(`/api/chart/candles?symbol=${encodeURIComponent(topVsa.sym)}`, {}, 15000);
          if (cdlRes && cdlRes.ok && Array.isArray(cdlRes.candles) && cdlRes.candles.length > 5) {
            const all = cdlRes.candles.map(x => ({
              date: String(x.time || x.date || ''),
              o: Number(x.open ?? x.o ?? 0),
              h: Number(x.high ?? x.h ?? 0),
              l: Number(x.low ?? x.l ?? 0),
              c: Number(x.close ?? x.c ?? 0),
              v: Number(x.volume ?? x.v ?? 0)
            })).filter(x => x.c > 0);
            const sma20All = all.map((_, idx) => idx < 19 ? null : r2(all.slice(idx - 19, idx + 1).reduce((s, b) => s + b.c, 0) / 20));
            const sl = all.slice(-60);
            const sm = sma20All.slice(-60);
            const pVals = [...sl.map(c => c.l), ...sl.map(c => c.h), topVsa.entryPrice, topVsa.target1, topVsa.stopLoss].filter(v => v > 0);
            const pMin = Math.min(...pVals), pMax = Math.max(...pVals), span = Math.max(1, pMax - pMin);
            const maxV = Math.max(1, ...sl.map(c => c.v));
            const colors = sl.map(c => (c.c >= c.o ? '#22c55e' : '#ef4444'));
            const volColors = sl.map(c => (c.c >= c.o ? 'rgba(34,197,94,0.34)' : 'rgba(239,68,68,0.34)'));
            const tick = Math.max(0.35, span * 0.004);
            const chartCfg = {
              type: 'bar',
              data: {
                labels: sl.map(c => c.date.slice(5)),
                datasets: [
                  { type: 'bar', label: 'High-Low', data: sl.map(c => [c.l, c.h]), yAxisID: 'y', backgroundColor: colors, barThickness: 2, grouped: false, order: 2 },
                  { type: 'bar', label: 'Candles', data: sl.map(c => { const lo = Math.min(c.o, c.c), hi = Math.max(c.o, c.c); return [lo, hi === lo ? lo + tick : hi]; }), yAxisID: 'y', backgroundColor: colors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 1 },
                  { type: 'line', label: 'SMA 20', data: sm, yAxisID: 'y', borderColor: '#f59e0b', borderWidth: 2, pointRadius: 0, tension: 0.2, order: 0 },
                  { type: 'bar', label: 'VSA Volume', data: sl.map(c => c.v), yAxisID: 'yVol', backgroundColor: volColors, barPercentage: 0.76, categoryPercentage: 0.86, grouped: false, order: 5 },
                  { type: 'line', label: `Entry ${topVsa.entryPrice}`, data: sl.map(() => topVsa.entryPrice), yAxisID: 'y', borderColor: '#22c55e', borderWidth: 1.5, borderDash: [6, 4], pointRadius: 0, order: 0 },
                  { type: 'line', label: `Stop ${topVsa.stopLoss}`, data: sl.map(() => topVsa.stopLoss), yAxisID: 'y', borderColor: '#ef4444', borderWidth: 1.5, borderDash: [3, 3], pointRadius: 0, order: 0 }
                ]
              },
              options: {
                layout: { padding: { top: 8, right: 12, bottom: 8, left: 8 } },
                plugins: {
                  title: { display: true, text: `VSA Chart: ${topVsa.sym} | ${topVsa.signal} | Vol ${topVsa.rvol}x | ClosePos ${topVsa.closePosPct}%`, color: '#f8fafc', font: { size: 14, weight: 'bold' } },
                  legend: { labels: { color: '#cbd5e1', boxWidth: 12, font: { size: 11 } } }
                },
                scales: {
                  x: { ticks: { color: '#94a3b8', maxTicksLimit: 10, maxRotation: 0 }, grid: { color: 'rgba(148,163,184,0.08)' } },
                  y: { position: 'right', min: r2(Math.max(0, pMin - span * 0.30)), max: r2(pMax + span * 0.08), ticks: { color: '#e2e8f0' }, grid: { color: 'rgba(148,163,184,0.12)' } },
                  yVol: { position: 'left', display: false, min: 0, max: Math.round(maxV * 4.2), grid: { display: false } }
                }
              }
            };
            const png = await renderQuickChartPng(chartCfg, 960, 540, '3');
            await sendPhoto(chatId, png, `vsa_${topVsa.sym}.png`, `🕯️ <b>VSA Chart — ${esc(topVsa.sym)}</b>\n${esc(topVsa.signal)} | Vol <b>${topVsa.rvol}x</b> • Spread <b>${topVsa.rSpread}x</b> • Flow <b>${topVsa.brokerFlowPct >= 0 ? '+' : ''}${topVsa.brokerFlowPct}%</b>`);
          }
        } catch (imgErr) {}

        const bullLines = bull.slice(0, 6).map((x, i) =>
          `${i + 1}. <b>${esc(x.sym)}</b> Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) | Vol <b>${x.rvol}x</b> | ClosePos ${x.closePosPct}% | Flow ${x.brokerFlowPct >= 0 ? '+' : ''}${x.brokerFlowPct}%\n   ${esc(x.signal)}`
        ).join('\n');
        const bearLines = bear.slice(0, 4).map((x, i) =>
          `${i + 1}. <b>${esc(x.sym)}</b> Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) | Vol <b>${x.rvol}x</b> | ClosePos ${x.closePosPct}%\n   ${esc(x.signal)}`
        ).join('\n');

        const top3 = [...bull, ...bear].slice(0, 3).map(x => x.sym);
        await sendMessage(chatId, [
          `🕯️ <b>Volume Spread Analysis (VSA) — ${esc(d.sessionDate)}</b>`,
          sym ? `<i>Single-stock VSA audit for <b>${esc(sym)}</b>: ${esc(topVsa.explanation)}</i>` : `🟢 Bullish VSA: <b>${d.bullishCount}</b> | 🔴 Bearish Upthrust Traps: <b>${d.bearishCount}</b>`,
          ``,
          bullLines ? `<b>🟢 Bullish VSA (SOS Markup / Stopping Volume / No Supply):</b>\n${bullLines}` : '',
          bearLines ? `\n<b>🔴 Bearish VSA Warnings (Upthrust / Distribution Traps):</b>\n${bearLines}` : '',
          `\n<i>Check any stock VSA: <code>/vsa NABIL</code></i>`
        ].filter(Boolean).join('\n'), {
          reply_markup: {
            inline_keyboard: [
              top3.map(s => ({ text: `📊 Chart ${s}`, callback_data: `chart:${s}` })),
              top3.map(s => ({ text: `🏦 Hold ${s}`, callback_data: `holding:${s}` })),
              [{ text: '🚨 CAN SLIM', callback_data: 'canslim:' }, { text: '🧭 Sectors', callback_data: 'sector:' }]
            ]
          }
        });
        return;
      }

      if (action === 'fundamental' || action === 'fund') {
        const sym = (param || 'NABIL').toUpperCase().split(/\s+/)[0];
        const [d, liveRes] = await Promise.all([
          localJson(`/api/agent/fundamental?sym=${encodeURIComponent(sym)}&ai=0`, {}, 25000),
          localJson(`/api/nepse/live?sym=${encodeURIComponent(sym)}`, {}, 10000).catch(() => null)
        ]);
        if (!d || !d.ok) {
          await sendMessage(chatId, `❌ ${esc(d?.error || `Fundamental analysis unavailable for ${sym}`)}`);
          return;
        }
        const f = d.fundamentals || {};
        const fsStats = d.floorsheetStats || {};
        const audit = d.antigravityAudit || {};
        const wb = d.warrenBuffett || {};
        const js = d.jimSimons || {};
        const jp = js.entryExitPlan || {};
        const ws = d.wallStreetHighWinRate || {};
        const wp = ws.entryExitPlan || {};
        const live = liveRes && liveRes.ok ? liveRes.stock : null;

        const ltp = live?.ltp ?? f.marketPrice ?? fsStats.ltp ?? 'N/A';
        const pct = live?.pct ?? f.pctChange ?? fsStats.pct ?? 0;
        const mcapArba = f.marketCap ? r2(Number(f.marketCap) / 1e9) : null;
        const roePct = (f.eps && f.bvps && Number(f.bvps) > 0) ? r2((Number(f.eps) / Number(f.bvps)) * 100) : null;
        const wbInsights = Array.isArray(wb.actionableInsights) ? wb.actionableInsights.map(x => `• ${esc(x)}`).join('\n') : '';
        const strengths = Array.isArray(audit.strengths) && audit.strengths.length ? `\n✅ <b>Strengths:</b> ${esc(audit.strengths.slice(0, 3).join(' | '))}` : '';
        const risks = Array.isArray(audit.risks) && audit.risks.length ? `\n⚠️ <b>Risks:</b> ${esc(audit.risks.slice(0, 3).join(' | '))}` : '';

        await sendMessage(chatId, [
          `🏛️ <b>FULL FUNDAMENTAL ANALYSIS — ${esc(sym)}</b>`,
          `🏢 <b>${esc(d.companyName || f.companyName || sym)}</b> | Sector: <b>${esc(f.sector || 'NEPSE')}</b>`,
          `💰 LTP: <b>Rs ${ltp}</b> (${pct >= 0 ? '+' : ''}${pct}%) | 52W Range: Rs ${f.low52w ?? '-'} – ${f.high52w ?? '-'}`,
          `📊 120D Avg: Rs ${f.avg120 ?? '-'} | 180D Avg: Rs ${f.avg180 ?? '-'}${mcapArba ? ` | MCap: <b>Rs ${mcapArba} Arba</b>` : ''}`,
          ``,
          `<b>1️⃣ Core Financial Ratios (${esc(f.source || 'Live')}):</b>`,
          `• EPS: <b>Rs ${f.eps ?? 'N/A'}</b>${f.epsNote ? ` (${esc(f.epsNote)})` : ''}`,
          `• P/E Ratio: <b>${f.pe ?? 'N/A'}x</b> | Book Value (BVPS): <b>Rs ${f.bvps ?? 'N/A'}</b> | P/B: <b>${f.pbv ?? 'N/A'}x</b>`,
          `• Implied ROE: <b>${roePct !== null ? roePct + '%' : 'N/A'}</b> | 1Y Yield: <b>${f.yield1yr ?? 'N/A'}%</b>`,
          `• Dividend History: Cash <b>${f.cashDivPct ?? 0}%</b> + Bonus <b>${f.bonusDivPct ?? 0}%</b> = Total <b>${f.totalDivPct ?? 0}%</b>`,
          `• Antigravity Audit: <b>${esc(audit.verdict || 'ANALYZED')}</b> (${audit.score ?? '-'}/100) | Broker Flow: <b>${fsStats.top3BrokerNetFlowPct ?? 0}%</b>${strengths}${risks}`,
          ``,
          `<b>2️⃣ Warren Buffett Value Check:</b>`,
          `• Intrinsic Value: <b>${esc(wb.intrinsicValueText || 'N/A')}</b>`,
          `• Price vs BVPS: ${esc(wb.priceVsBvpsText || 'N/A')}`,
          `• Margin of Safety: <b>${esc(wb.marginOfSafetyText || 'N/A')}</b>`,
          wbInsights,
          ``,
          `<b>3️⃣ Jim Simons Quant Plan (${esc(js.signal || 'WAIT')}):</b>`,
          `• Entry: <b>Rs ${jp.entryPrice || js.idealBuyPrice || '-'}</b> | T1: <b>Rs ${jp.exitTarget1 || js.meanTarget || '-'}</b> | Stop: <b>Rs ${jp.stopLoss || js.quantStop || '-'}</b>`,
          `• Z-Score: ${js.zScore ?? '-'}σ | RSI(14): ${js.rsi14 ?? '-'} | SMA20: Rs ${js.sma20 ?? '-'}`,
          ``,
          `<b>4️⃣ Wall St Connors RSI(2) (${esc(ws.signal || 'WAIT')}):</b>`,
          `• Entry: <b>Rs ${wp.entryPrice || ws.entryPrice || '-'}</b> | T1: <b>Rs ${wp.exitTarget1 || ws.exitTarget || '-'}</b> | Stop: <b>Rs ${wp.stopLoss || ws.stopLoss || '-'}</b>`,
          `• 2024–26 Backtest Win Rate: <b>${ws.backtestWinRatePct ?? 'N/A'}%</b> (${ws.backtestWins || 0}/${ws.backtestTrades || 0})`
        ].filter(Boolean).join('\n'), stockInlineButtons(sym));
        return;
      }

      if (action === 'status') {
        const [au, ver, llm] = await Promise.all([
          localJson('/api/floorsheet/auto-update/status'),
          localJson('/api/chart/uploaded-version'),
          localJson('/api/openllm/models')
        ]);
        await sendMessage(chatId, [
          `🖥 <b>NEPSE Terminal Live Status</b>`,
          `🕒 Clock: <b>${esc(au.nst?.timeStr || '')}</b> (${au.nst?.isMarketOpen ? '🟢 NEPSE OPEN' : '🌙 Closed'})`,
          `📅 Latest Floorsheet: <b>${esc(ver.latestDate || 'N/A')}</b> (${ver.totalSessions || 0} sessions • ${ver.totalSymbols || 0} charts)`,
          `⚡ Auto-Updater: ${au.autoUpdate?.running ? '⏳ Running…' : '✅ Ready'} (Last: ${esc(au.autoUpdate?.lastCompletedAt || 'Boot')})`,
          `🧠 Local Open LLM: ${llm.online ? ('🟢 Online (' + esc((llm.models || []).join(', ')) + ')') : '🔴 Offline'}`
        ].join('\n'), {
          reply_markup: { inline_keyboard: [[{ text: '🔄 Update Market Data Now', callback_data: 'update:' }, { text: '📊 Market Summary', callback_data: 'market:' }]] }
        });
        return;
      }

      if (action === 'update') {
        const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : null;
        await sendMessage(chatId, `⏳ <b>Updating NEPSE Market Data${targetDate ? ' for ' + esc(targetDate) : ' (Auto Catch-Up)'}…</b>`);
        const res = await localJson('/api/floorsheet/auto-update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date: targetDate, force: !!targetDate, wait: true })
        }, 180000);
        await localJson('/api/chart/uploaded-version?force=1');
        const mkt = await buildMarketSummaryPayload();
        await sendMessage(chatId, `${res.ok ? '✅ <b>Market Data Updated &amp; All Charts Synced!</b>' : 'ℹ️ <b>Update Check Complete:</b> ' + esc(res.error || 'Already on latest closed session')}\n\n${mkt.text}`, mkt.extra);
        return;
      }

      if (action === 'market' || action === 'regime') {
        const mkt = await buildMarketSummaryPayload();
        await sendMessage(chatId, mkt.text, mkt.extra);
        return;
      }

      if (action === 'watch') {
        const syms = param.toUpperCase().split(/[\s,]+/).filter(x => /^[A-Z0-9]{2,12}$/.test(x));
        if (syms.length) {
          saveConfig({ watchlist: syms.slice(0, 12) });
          await sendMessage(chatId, `⭐ Watchlist updated: <b>${esc(syms.slice(0, 12).join(', '))}</b>`);
        }
        action = 'watchlist';
      }

      if (action === 'watchlist') {
        const list = loadConfig().watchlist;
        const liveAll = await localJson('/api/nepse/live').catch(() => null);
        const liveMap = {};
        if (liveAll && liveAll.ok && Array.isArray(liveAll.stocks)) {
          liveAll.stocks.forEach(s => { liveMap[s.sym] = s; });
        }
        const rows = await Promise.all(list.slice(0, 8).map(async sym => {
          try {
            const m = await localJson('/api/mcp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'nepse_stock_floorsheet', arguments: { symbol: sym } } })
            });
            const d = JSON.parse(m?.result?.content?.[0]?.text || '{}');
            const lv = liveMap[sym];
            if (!d.ok && !lv) return `• <b>${esc(sym)}</b>: No trade in latest session`;
            const ltp = lv ? lv.ltp : d.ltp;
            const pct = lv ? lv.pct : calcAccuratePct(d);
            const em = pct > 0 ? '🟢' : (pct < 0 ? '🔴' : '⚪');
            const flowPart = d.ok ? ` | VWAP ${d.vwap} | Flow ${d.top3BrokerNetFlowPct >= 0 ? '+' : ''}${d.top3BrokerNetFlowPct}%` : ` | Turn ${lv.turnoverCr}Cr`;
            return `${em} <b>${esc(sym)}</b>: Rs ${ltp} (${pct >= 0 ? '+' : ''}${pct}%)${flowPart}`;
          } catch (e) { return `• <b>${esc(sym)}</b>: Error`; }
        }));
        const kb = list.slice(0, 6).reduce((acc, s, i) => {
          if (i % 3 === 0) acc.push([]);
          acc[acc.length - 1].push({ text: `📈 ${s}`, callback_data: `stock:${s}` });
          return acc;
        }, []);
        const dt = liveAll?.tradeDate ? ` (${esc(liveAll.tradeDate)})` : '';
        await sendMessage(chatId, `⭐ <b>Your NEPSE Watchlist${dt}</b>\n${rows.join('\n')}\n\n<i>Edit anytime: <code>/watch NABIL CIT SHIVM HDL</code></i>`, { reply_markup: { inline_keyboard: kb } });
        return;
      }

      if (action === 'stock') {
        const sym = (param || 'NABIL').toUpperCase();
        const [mcpRes, cdlRes, liveRes] = await Promise.all([
          localJson('/api/mcp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'nepse_stock_floorsheet', arguments: { symbol: sym } } })
          }),
          localJson(`/api/chart/candles?symbol=${encodeURIComponent(sym)}`).catch(() => null),
          localJson(`/api/nepse/live?sym=${encodeURIComponent(sym)}`).catch(() => null)
        ]);
        const d = JSON.parse(mcpRes?.result?.content?.[0]?.text || '{}');
        const lv = liveRes && liveRes.ok ? liveRes.stock : null;
        if (!d.ok && !lv) {
          await sendMessage(chatId, `❌ ${esc(d.error || 'Stock not found in latest session')}`);
          return;
        }
        const useLv = !!(lv && (!d.date || (liveRes.tradeDate && liveRes.tradeDate >= d.date)));
        const ltp = useLv ? lv.ltp : d.ltp;
        const pct = useLv ? lv.pct : calcAccuratePct(d);
        const openPx = useLv ? lv.open : d.open;
        const highPx = useLv ? lv.high : d.high;
        const lowPx = useLv ? lv.low : d.low;
        const prevPx = useLv ? lv.prevClose : d.prevClose;
        const qty = useLv ? lv.volume : d.qty;
        const turnCr = useLv ? lv.turnoverCr : d.turnoverCr;
        const dtStr = useLv ? (liveRes.asOfDate || liveRes.tradeDate) : d.date;
        const buyers = (d.topBuyers || []).slice(0, 3).map(b => `#${b.broker} (${b.pct}%)`).join(', ');
        const sellers = (d.topSellers || []).slice(0, 3).map(s => `#${s.broker} (${s.pct}%)`).join(', ');
        const barInfo = (cdlRes && cdlRes.ok) ? `📊 Chart History: <b>${cdlRes.count}</b> bars (${esc(cdlRes.fromDate)} → ${esc(cdlRes.toDate)})` : '';
        await sendMessage(chatId, [
          `📈 <b>${esc(sym)}</b> (${esc(lv?.name || d.name || sym)}) — ${esc(dtStr)}`,
          `LTP: <b>Rs ${ltp}</b> (${pct >= 0 ? '+' : ''}${pct}%)${d.vwap ? ` | VWAP: <b>Rs ${d.vwap}</b>` : ''}`,
          `OHLC: O ${openPx} • H ${highPx} • L ${lowPx} • Prev ${prevPx}`,
          `Volume: <b>${Number(qty || 0).toLocaleString()}</b> sh | Turnover: <b>Rs ${turnCr} Cr</b>${d.trades ? ` (${d.trades} trades)` : ''}`,
          buyers ? `🟢 Top Buyers (${esc(d.date)}): ${esc(buyers)}` : '',
          sellers ? `🔴 Top Sellers (${esc(d.date)}): ${esc(sellers)}` : '',
          d.ok ? `⚖️ Top-3 Net Broker Flow: <b>${d.top3BrokerNetFlowPct >= 0 ? '+' : ''}${d.top3BrokerNetFlowPct}%</b>` : '',
          barInfo
        ].filter(Boolean).join('\n'), stockInlineButtons(sym));
        return;
      }

      if (action === 'plan') {
        const sym = (param || 'NABIL').toUpperCase();
        const d = await localJson(`/api/agent/fundamental?sym=${encodeURIComponent(sym)}&ai=0`);
        const wb = d.warrenBuffett || {};
        const js = d.jimSimons || {};
        const jp = js.entryExitPlan || {};
        const ws = d.wallStreetHighWinRate || {};
        const wp = ws.entryExitPlan || {};
        const jsBe = jp.entryPrice ? r2(jp.entryPrice * 1.0085) : null;
        await sendMessage(chatId, [
          `🏛️ <b>${esc(sym)} — Complete Entry &amp; Exit Plans</b>`,
          ``,
          `<b>1️⃣ Warren Buffett Value:</b>`,
          `• Intrinsic: <b>${esc(wb.intrinsicValueText || 'N/A')}</b>`,
          `• ${esc(wb.priceVsBvpsText || '')}`,
          `• Margin of Safety: <b>${esc(wb.marginOfSafetyText || 'N/A')}</b>`,
          ``,
          `<b>2️⃣ Jim Simons Quant (${esc(js.signal || 'WAIT')}):</b>`,
          `• Entry: <b>Rs ${jp.entryPrice || js.idealBuyPrice}</b> (${esc(jp.entryZone || '')})`,
          `• Exit T1: <b>Rs ${jp.exitTarget1 || js.meanTarget}</b> (${jp.riskReward1 || '-'}R) | T2: Rs ${jp.exitTarget2 || js.upperBandTarget}`,
          `• Hard Stop: <b>Rs ${jp.stopLoss || js.quantStop}</b> | Fee Break-Even: ~Rs ${jsBe || '-'}`,
          `• Stats: Z=${js.zScore}σ • RSI(14)=${js.rsi14} • Mean Rs ${js.sma20}`,
          ``,
          `<b>3️⃣ Wall St Connors RSI(2) (${esc(ws.signal || 'WAIT')}):</b>`,
          `• Entry: <b>Rs ${wp.entryPrice || ws.entryPrice}</b> (RSI-2: ${ws.rsi2} • SMA${ws.trendPeriod}: Rs ${ws.trendSma})`,
          `• Exit T1: <b>Rs ${wp.exitTarget1 || ws.exitTarget}</b> | T2: Rs ${wp.exitTarget2 || ws.exitTarget2}`,
          `• Hard Stop: <b>Rs ${wp.stopLoss || ws.stopLoss}</b> | 2024–26 Win Rate: <b>${ws.backtestWinRatePct ?? 'N/A'}%</b> (${ws.backtestWins || 0}/${ws.backtestTrades || 0})`
        ].join('\n'), stockInlineButtons(sym));
        return;
      }

      if (action === 'candle') {
        const sym = (param || 'NABIL').toUpperCase();
        const d = await localJson('/api/agent/candle-forecast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sym, ai: '0' })
        });
        if (!d.ok) { await sendMessage(chatId, `❌ ${esc(d.error || 'Error')}`); return; }
        const f = d.forecast || {};
        const c0 = (d.recentCandles || [])[0] || {};
        await sendMessage(chatId, [
          `🕯️ <b>${esc(sym)} Candle &amp; Volume Forecast</b>`,
          `Verdict: <b>${esc(f.decision)}</b> (LTP Rs ${f.currentPrice})`,
          `Latest (${esc(c0.date)}): ${esc(c0.pattern)} | Vol ${c0.rvol}x | ${esc(c0.vsaSignal)}`,
          `🟢 Buy Price: <b>Rs ${f.buyPrice}</b> | 🔴 Sell T1: <b>Rs ${f.sellTarget1}</b> (T2: Rs ${f.sellTarget2})`,
          `🛑 Stop-Loss: <b>Rs ${f.stopLoss}</b> | 🔮 5D–10D Range: Rs ${f.forecastLow}–${f.forecastHigh}`,
          `OBV: ${esc(f.obvTrend)} | RSI14: ${f.rsi14} | Broker Flow: ${f.brokerFlowPct}%`
        ].join('\n'), stockInlineButtons(sym));
        return;
      }

      if (action === 'scan') {
        const d = await localJson('/api/agent/scanner', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'all', limit: 6, ai: '0' })
        });
        const buyList = (d.scanData?.topBuy || []).slice(0, 5);
        const buys = buyList.map(x =>
          `🟢 <b>${esc(x.sym)}</b> Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) • Z=${x.zScore}σ • Flow=${x.top3BrokerNetFlowPct}%`
        ).join('\n');
        const sells = (d.scanData?.topSell || []).slice(0, 4).map(x =>
          `🔴 <b>${esc(x.sym)}</b> Rs ${x.ltp} • Z=${x.zScore}σ • ${esc(x.signal)}`
        ).join('\n');
        const kb = buyList.slice(0, 3).map(x => ({ text: `🧮 Plan ${x.sym}`, callback_data: `plan:${x.sym}` }));
        await sendMessage(chatId, [
          `🎯 <b>MCP Quantitative Stock Scanner (${esc(d.sessionDate || '')})</b>`,
          buys || 'No buy signals.',
          sells ? `\n<b>Overextended / Sell Watch:</b>\n${sells}` : ''
        ].filter(Boolean).join('\n'), kb.length ? { reply_markup: { inline_keyboard: [kb] } } : {});
        return;
      }

      if (action === 'news') {
        const sym = (param || 'NABIL').toUpperCase();
        const d = await localJson(`/api/agent/news?sym=${encodeURIComponent(sym)}&ai=0`);
        const arts = (d.articles || []).slice(0, 5).map((a, i) =>
          `${i + 1}. [${esc(a.sentiment)}] ${esc(a.title)} (${esc(a.source || '')})`
        ).join('\n');
        await sendMessage(chatId, `📰 <b>${esc(sym)} News (${esc(d.sentimentSummary?.overall || 'NEUTRAL')})</b>\n${arts || 'No recent headlines found.'}`, stockInlineButtons(sym));
        return;
      }

      if (action === 'live') {
        const sym = String(param || '').trim().toUpperCase().split(/\s+/)[0];
        if (sym) {
          const d = await localJson(`/api/nepse/live?sym=${encodeURIComponent(sym)}&force=1`, {}, 15000);
          if (!d || !d.ok || !d.stock) {
            await sendMessage(chatId, `❌ ${esc(d?.error || `No live NEPSE quote found for ${sym}`)}`);
            return;
          }
          const s = d.stock;
          const em = s.pct > 0 ? '🟢' : (s.pct < 0 ? '🔴' : '⚪');
          await sendMessage(chatId, [
            `⚡ <b>LIVE NEPSE Quote — ${esc(s.sym)}</b>`,
            `🏢 ${esc(s.name)}`,
            `${em} LTP: <b>Rs ${s.ltp}</b> (${s.change >= 0 ? '+' : ''}${s.change} / <b>${s.pct >= 0 ? '+' : ''}${s.pct}%</b>)`,
            `OHLC: O ${s.open} • H ${s.high} • L ${s.low} • Prev ${s.prevClose}`,
            `Volume: <b>${Number(s.volume || 0).toLocaleString()}</b> sh (LTV ${s.ltv}) | Turn: <b>Rs ${s.turnoverCr} Cr</b>`,
            `🕒 ${esc(d.asOfDate)} • ${esc(d.source)}`
          ].join('\n'), stockInlineButtons(s.sym));
          return;
        }
        const d = await localJson('/api/nepse/live?force=1', {}, 15000);
        if (!d || !d.ok) { await sendMessage(chatId, `❌ ${esc(d?.error || 'Live feed unavailable')}`); return; }
        const sm = d.summary || {};
        const gainers = (d.topGainers || []).slice(0, 4).map(x => `🟢 <b>${esc(x.sym)}</b> Rs ${x.ltp} (+${x.pct}%)`).join('\n');
        const losers = (d.topLosers || []).slice(0, 3).map(x => `🔴 <b>${esc(x.sym)}</b> Rs ${x.ltp} (${x.pct}%)`).join('\n');
        const turn = (d.topTurnover || []).slice(0, 3).map(x => `💰 <b>${esc(x.sym)}</b> Rs ${x.turnoverCr} Cr (${x.pct >= 0 ? '+' : ''}${x.pct}%)`).join('\n');
        await sendMessage(chatId, [
          `⚡ <b>LIVE NEPSE Market Extractor</b>`,
          `🕒 ${esc(d.asOfDate)}`,
          `📊 Scrips: <b>${sm.totalStocks}</b> | Turnover: <b>Rs ${sm.totalTurnoverCr} Cr</b>`,
          `📈 Adv: <b>${sm.advances}</b> (${sm.breadthPct}%) | 📉 Dec: <b>${sm.declines}</b> | ➖ Unch: ${sm.unchanged}`,
          `\n<b>Top Gainers:</b>\n${gainers}`,
          `\n<b>Top Losers:</b>\n${losers}`,
          `\n<b>Top Turnover:</b>\n${turn}`,
          `\n<i>Check any stock live: <code>/live NABIL</code></i>`
        ].join('\n'), {
          reply_markup: { inline_keyboard: [[{ text: '🔄 Refresh Live', callback_data: 'live:' }, { text: '🧭 Sectors', callback_data: 'sector:' }]] }
        });
        return;
      }

      if (action === 'algo' || action === 'train') {
        const sym = (param || 'NABIL').toUpperCase().split(/\s+/)[0];
        const isTrain = action === 'train';
        if (isTrain) {
          await sendMessage(chatId, `🧬 <i>Running evolutionary walk-forward self-training for <b>${esc(sym)}</b> (16 generations × 26 policies)…</i>`);
        }
        const d = isTrain
          ? await localJson('/api/algo/train', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sym, generations: 16, population: 26 })
            }, 30000)
          : await localJson(`/api/algo/signal?sym=${encodeURIComponent(sym)}`, {}, 30000);

        if (!d || !d.ok) {
          await sendMessage(chatId, `❌ ${esc(d?.error || 'Algo training failed')}`);
          return;
        }
        const rec = d.record || {};
        const sig = d.liveSignal || {};
        const oos = rec.oosMetrics || {};
        const trn = rec.trainMetrics || {};
        const p = rec.bestPolicy || {};
        const badge = sig.action && sig.action.startsWith('BUY') ? '🟢' : (sig.action && sig.action.startsWith('SELL') ? '🔴' : '🟡');

        await sendMessage(chatId, [
          `🤖 <b>Self-Training Agentic Algo AI — ${esc(sym)}</b>`,
          `${badge} Verdict: <b>${esc(sig.action)}</b> (Confidence: <b>${sig.confidencePct}%</b> | Score ${sig.compositeScore} vs Thresh ${sig.buyThreshold})`,
          `💰 Entry: <b>Rs ${sig.entryPrice}</b> | 🎯 Target: <b>Rs ${sig.takeProfit}</b> (${sig.riskReward}R)`,
          `🛑 Hard Stop: <b>Rs ${sig.stopLoss}</b> | Trail Stop: Rs ${sig.trailStop} | Break-Even: Rs ${sig.feeBreakEven}`,
          `⚖️ Quarter-Kelly Position Size: <b>${sig.positionSizePct}%</b> of capital`,
          ``,
          `<b>🧬 Self-Training Brain (Cycle #${rec.trainingCycles} • ${rec.totalEpisodes} backtests):</b>`,
          `• Train (${esc(rec.trainRange)}): Win <b>${trn.winRatePct}%</b> | Ret <b>${trn.totalReturnPct >= 0 ? '+' : ''}${trn.totalReturnPct}%</b> | Sharpe ${trn.sharpe}`,
          `• Unseen OOS (${esc(rec.oosRange)}): Win <b>${oos.winRatePct}%</b> | Ret <b>${oos.totalReturnPct >= 0 ? '+' : ''}${oos.totalReturnPct}%</b> | Sharpe ${oos.sharpe} | MaxDD ${oos.maxDrawdownPct}%`,
          `• Learned Genome: EMA(${p.fastEmaChoice}/${p.slowEmaChoice}) • RSI Buy≤${p.rsiBuy} • Z≤${p.zBuy}σ • SL ${p.stopLossPct}% • TP ${p.takeProfitPct}%`
        ].join('\n'), {
          reply_markup: {
            inline_keyboard: [
              [
                { text: `🧬 Retrain ${sym}`, callback_data: `train:${sym}` },
                { text: `📊 Chart ${sym}`, callback_data: `chart:${sym}` },
                { text: `🧮 Plan ${sym}`, callback_data: `plan:${sym}` }
              ]
            ]
          }
        });
        return;
      }

      if (action === 'reset') {
        await localJson('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clearHistory: true, sessionId: `tg_${chatId}` })
        }, 10000);
        await sendMessage(chatId, `🧹 <b>Newman AI conversation memory cleared.</b> Ask me any question!`);
        return;
      }

      if (action === 'ai') {
        if (!param) { await sendMessage(chatId, 'Usage: <code>/ai Explain quantum computing</code> or just type any question directly!'); return; }
        await sendMessage(chatId, `🧠 <i>Thinking (Newman AI)…</i>`);
        const d = await localJson('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: param, useMcp: true, sessionId: `tg_${chatId}` })
        }, 95000);
        const tools = (d.mcpToolsUsed || []).length ? `\n<i>🔌 MCP: ${esc(d.mcpToolsUsed.join(', '))}</i>` : '';
        await sendMessage(chatId, `🤖 <b>Newman AI (${esc(d.model || d.source || 'AI')}):</b>\n${esc(d.answer || d.error || 'No reply')}${tools}`);
        return;
      }

      await sendMessage(chatId, `Tap any button below or type a stock symbol like <code>NABIL</code>.`, { reply_markup: MAIN_REPLY_KEYBOARD });
    } catch (err) {
      await sendMessage(chatId, `❌ Error (${esc(action)}): ${esc(err.message)}`).catch(() => {});
    }
  }

  async function handleTextMessage(msg) {
    const chatId = String(msg.chat.id);
    const raw = String(msg.text || '').trim();
    if (!raw) return;

    // Map Reply Keyboard tap buttons cleanly to actions (strip Unicode \uFE0F variation selectors so iOS/Android/Desktop all match!)
    const stripVs = (s) => String(s || '').replace(/\uFE0F/g, '').toLowerCase().trim();
    const btnMap = {
      "🎯 today's picks": ['menu', 'picks'],
      '🎯 buy / sell today': ['daily', ''],
      '📚 all strategies': ['menu', 'strategies'],
      '📚 strategies': ['menu', 'strategies'],
      '📊 market & map': ['menu', 'market'],
      '🏦 brokers & flow': ['menu', 'brokers'],
      '🔍 check stock': ['menu', 'stock'],
      '💃 can can': ['cancan', ''],
      '🏆 best trade': ['winner', ''],
      '🏆 winning trade': ['winner', ''],
      '🗺 heatmap': ['heatmap', ''],
      '📊 market': ['market', ''],
      '🧭 sectors': ['sector', ''],
      '🏦 top 10 brokers': ['top10', ''],
      '🤖 ask ai': ['menu', 'ai'],
      '⚡ ask x ai': ['xchat', ''],
      '🚨 can slim': ['canslim', ''],
      '🕯 vsa': ['strategies', 'vsa_er'],
      '🏛 regime': ['regime', ''],
      '🔄 update data': ['update', ''],
      '🎯 scan picks': ['scan', ''],
      '⭐ watchlist': ['watchlist', ''],
      '🖥 status': ['status', ''],
      '🏛 fundamental nabil': ['fundamental', 'NABIL'],
      '🏦 holding nabil': ['holding', 'NABIL'],
      '🤖 algo nhpc': ['algo', 'NHPC'],
      '📊 chart nabil': ['chart', 'NABIL'],
      '🧮 plan nabil': ['plan', 'NABIL'],
      '🕯 candle nabil': ['candle', 'NABIL'],
      '❓ help': ['help', '']
    };
    const normRaw = stripVs(raw);
    const mapped = btnMap[normRaw];
    if (mapped) {
      if (mapped[0] !== 'xchat' && !(mapped[0] === 'menu' && mapped[1] === 'ai')) {
        state.naasaXChatUsers.delete(chatId);
      }
      return dispatchAction(chatId, mapped[0], mapped[1]);
    }

    // Natural plain-English shortcuts so the user never has to remember "/" commands!
    if (/^(hi|hello|hey|menu|start|help|home)$/i.test(normRaw)) {
      return dispatchAction(chatId, 'start', '');
    }
    if (/^(buy\s*\/?\s*sell(\s+today)?|what\s+to\s+buy|which\s+stock\s+to\s+buy|daily(\s+update|\s+brief)?)$/i.test(normRaw)) {
      return dispatchAction(chatId, 'daily', '');
    }
    const mChart = normRaw.match(/^(?:chart\s+([a-z0-9]+)|([a-z0-9]+)\s+chart)$/i);
    if (mChart) return dispatchAction(chatId, 'chart', (mChart[1] || mChart[2]).toUpperCase());
    const mFund = normRaw.match(/^(?:(?:fundamental|fund)\s+([a-z0-9]+)|([a-z0-9]+)\s+(?:fundamental|fund))$/i);
    if (mFund) return dispatchAction(chatId, 'fundamental', (mFund[1] || mFund[2]).toUpperCase());
    const mBuySell = normRaw.match(/^(?:should\s+i\s+(?:buy|sell)|can\s+i\s+buy|buy\s+or\s+sell|chief|verdict)\s+([a-z0-9]+)\??$/i);
    if (mBuySell) return dispatchAction(chatId, 'chief', mBuySell[1].toUpperCase());

    if (/^[^\w/]*(winning\s*trade|best\s*stock|backtest\s*pick|find\s*trade|winner)$/i.test(normRaw)) {
      return dispatchAction(chatId, 'winner', '');
    }
    if (/^[^\w/]*(top\s*10(\s*brokers?)?|top\s*brokers?)(\s+\d{4}-\d{2}-\d{2})?$/i.test(normRaw)) {
      const mDate = normRaw.match(/\d{4}-\d{2}-\d{2}/);
      return dispatchAction(chatId, 'top10', mDate ? mDate[0] : '');
    }
    if (/^[^\w/]*(heat\s*map|heatmap)(\s+[A-Za-z\s]+)?$/i.test(normRaw)) {
      return dispatchAction(chatId, 'heatmap', normRaw.replace(/^[^\w/]*(heat\s*map|heatmap)/i, '').trim());
    }
    if (/^[^\w/]*(all\s*strategies|strategies|naasa\s*strategies|pdf\s*strategies)(\s+[A-Za-z0-9_]+)?$/i.test(normRaw)) {
      return dispatchAction(chatId, 'strategies', normRaw.replace(/^[^\w/]*(all\s*strategies|strategies|naasa\s*strategies|pdf\s*strategies)/i, '').trim());
    }
    if (/^[^\w/]*(flz|ftr|caps|order\s*block|ob|vcp|wyckoff|stage|weinstein|oneil)(\s+[A-Za-z0-9]+)?$/i.test(normRaw)) {
      const m = normRaw.match(/^[^\w/]*(flz|ftr|caps|order\s*block|ob|vcp|wyckoff|stage|weinstein|oneil)(?:\s+([A-Za-z0-9]+))?$/i);
      const act = m[1].toLowerCase().replace(/\s+/g, '') === 'orderblock' ? 'ob' : m[1].toLowerCase();
      return dispatchAction(chatId, act, m[2] || '');
    }
    if (/^[^\w/]*(can\s*can|cancan)(\s+[A-Za-z0-9]+)?$/i.test(normRaw)) {
      return dispatchAction(chatId, 'cancan', normRaw.replace(/^[^\w/]*(can\s*can|cancan)/i, '').trim());
    }
    if (/^[^\w/]*(can\s*slim|canslim|pocket\s*pivot)$/i.test(normRaw)) {
      return dispatchAction(chatId, 'canslim', '');
    }
    if (/^[^\w/]*vsa(\s+[A-Za-z0-9]+)?$/i.test(normRaw)) {
      return dispatchAction(chatId, 'vsa', normRaw.replace(/^[^\w/]*vsa/i, '').trim());
    }

    if (raw.startsWith('/')) {
      const parts = raw.split(/\s+/);
      const cmd = parts[0].slice(1).toLowerCase().split('@')[0];
      const rest = parts.slice(1).join(' ').trim();
      return dispatchAction(chatId, cmd, rest);
    }

    // If user is in interactive Naasa X AI Chat Mode, route every message straight to Ask X AI!
    if (state.naasaXChatUsers.has(chatId)) {
      if (/^(exit|quit|stop|back)$/i.test(raw)) return dispatchAction(chatId, 'exit', '');
      return dispatchAction(chatId, 'xask', raw);
    }

    // Direct "broker 58" or "holding NABIL" shortcut
    if (/^broker\s+#?\d+/i.test(raw)) {
      return dispatchAction(chatId, 'broker', raw.replace(/^broker\s+/i, '').trim());
    }
    if (/^holding\s+[A-Za-z0-9]+/i.test(raw)) {
      return dispatchAction(chatId, 'holding', raw.replace(/^holding\s+/i, '').trim());
    }

    // Direct sector name shortcut (e.g. typing "hydro", "commercial banks", "finance", "microfinance", "life insurance")
    if (/^(hydro|hydropower|power|bank|banks|commercial\s*banks?|development\s*banks?|dev\s*banks?|finance|microfinance|micro|laghubitta|life\s*insurance|life|non[\s-]*life(\s*insurance)?|insurance|manufacturing|mfg|hotels?(\s*&?\s*tourism)?|investment|trading|others?)$/i.test(raw)) {
      return dispatchAction(chatId, 'sector_stocks', raw);
    }

    // Direct stock symbol shortcut (e.g. typing "NABIL" or "CIT")
    if (/^[A-Za-z][A-Za-z0-9]{1,11}$/.test(raw)) {
      return dispatchAction(chatId, 'stock', raw.toUpperCase());
    }

    // Any natural language question routes directly to Newman AI (Open LLM + MCP)
    return dispatchAction(chatId, 'ai', raw);
  }

  async function handleCallbackQuery(cb) {
    const chatId = String(cb.message?.chat?.id || cb.from?.id || '');
    const messageId = cb.message?.message_id || null;
    const data = String(cb.data || '');
    try { await tgApi('answerCallbackQuery', { callback_query_id: cb.id }, '', 5000); } catch (e) {}
    if (!chatId || !data) return;
    const colon = data.indexOf(':');
    const action = colon >= 0 ? data.slice(0, colon) : data;
    const param  = colon >= 0 ? data.slice(colon + 1) : '';
    return dispatchAction(chatId, action, param, messageId);
  }

  async function pollLoop() {
    while (state.running) {
      const cfg = loadConfig();
      if (!cfg.token) { state.running = false; break; }
      try {
        state.lastPollAt = new Date().toISOString();
        const ctrl = new AbortController();
        state.abortCtrl = ctrl;
        const tid = setTimeout(() => ctrl.abort(), 32000);
        const r = await fetch(`https://api.telegram.org/bot${cfg.token}/getUpdates?timeout=25&offset=${state.offset}`, {
          signal: ctrl.signal
        });
        clearTimeout(tid);
        const j = await r.json();
        if (!j.ok) {
          state.lastError = j.description || `HTTP ${r.status}`;
          await new Promise(res => setTimeout(res, 5000));
          continue;
        }
        state.lastError = null;
        for (const upd of (j.result || [])) {
          state.offset = Math.max(state.offset, upd.update_id + 1);
          if (upd.callback_query) {
            handleCallbackQuery(upd.callback_query).catch(() => {});
          } else if (upd.message && upd.message.text) {
            handleTextMessage(upd.message).catch(() => {});
          }
        }
      } catch (err) {
        if (!state.running) break;
        if (err.name !== 'AbortError') {
          state.lastError = err.message;
          await new Promise(res => setTimeout(res, 4000));
        }
      }
    }
  }

  async function start() {
    const cfg = loadConfig();
    if (!cfg.token) {
      return { ok: false, error: 'Telegram Bot Token is required. Get one from @BotFather on Telegram.' };
    }
    const me = await tgApi('getMe', {}, cfg.token, 10000);
    state.botUsername = me.username || null;
    state.botFirstName = me.first_name || null;
    state.lastError = null;
    // Register native Telegram "/" menu commands so mobile users get 1-tap menu
    try { await tgApi('setMyCommands', { commands: BOT_COMMANDS }, cfg.token, 8000); } catch (e) {}
    saveConfig({ enabled: true });

    if (!state.running) {
      state.running = true;
      pollLoop().catch(() => {});
      console.log(`[Telegram Bot] Running as @${state.botUsername} (menu + inline buttons active)`);
    }
    return { ok: true, running: true, botUsername: state.botUsername, botFirstName: state.botFirstName };
  }

  function stop() {
    state.running = false;
    if (state.abortCtrl) {
      try { state.abortCtrl.abort(); } catch (e) {}
      state.abortCtrl = null;
    }
    saveConfig({ enabled: false });
    return { ok: true, running: false };
  }

  function getTargetChatIds(cfg) {
    const rawList = [
      ...(Array.isArray(cfg.chatIds) ? cfg.chatIds : []),
      ...String(cfg.chatId || '').split(','),
      ...String(process.env.TELEGRAM_CHAT_ID || '').split(','),
      '1078950870'
    ].map(x => String(x || '').trim()).filter(x => /^-?\d+$/.test(x));
    return Array.from(new Set(rawList));
  }

  function registerChatId(chatId) {
    const id = String(chatId || '').trim();
    if (!/^-?\d+$/.test(id)) return;
    const cur = loadConfig();
    const set = new Set(getTargetChatIds(cur));
    set.add(id);
    saveConfig({ chatId: id, chatIds: Array.from(set) });
  }

  async function pushMarketUpdate(reason = 'auto') {
    const cfg = loadConfig();
    const targets = getTargetChatIds(cfg);
    if (!cfg.token || !targets.length) {
      return { ok: false, error: 'Configure Bot Token and send /start to your bot first.' };
    }
    const [mkt, sr, ns] = await Promise.all([
      buildMarketSummaryPayload(),
      localJson('/api/market/sector-rotation').catch(() => null),
      localJson('/api/scanner/naasa-strategies?limit=5', {}, 35000).catch(() => null)
    ]);
    let secBlock = '';
    if (sr && sr.ok && Array.isArray(sr.sectors)) {
      const lead = sr.sectors.filter(s => s.phase.startsWith('LEADING')).map(s => `${s.sector} (+${s.rotationDeltaPct}%, ${s.leader?.sym || '-'})`).slice(0, 3);
      const imp  = sr.sectors.filter(s => s.phase.startsWith('IMPROVING')).map(s => `${s.sector} (${s.rotationDeltaPct >= 0 ? '+' : ''}${s.rotationDeltaPct}%, ${s.leader?.sym || '-'})`).slice(0, 3);
      const lag  = sr.sectors.filter(s => s.phase.startsWith('LAGGING')).map(s => `${s.sector} (${s.rotationDeltaPct}%)`).slice(0, 3);
      secBlock = [
        `\n🧭 <b>Daily Sector Rotation (${esc(sr.sessionDate)}):</b>`,
        lead.length ? `🟢 Leading: ${esc(lead.join(' • '))}` : '',
        imp.length  ? `🔵 Improving: ${esc(imp.join(' • '))}` : '',
        lag.length  ? `🔴 Lagging: ${esc(lag.join(' • '))}` : ''
      ].filter(Boolean).join('\n');
    }
    let stratBlock = '';
    if (ns && ns.ok) {
      const buys = (ns.bullish || []).slice(0, 3);
      const sells = (ns.bearish || []).slice(0, 2);
      const lines = [];
      if (buys.length) {
        lines.push(`\n\n📚 <b>13-Strategy Confluence BUY Alerts (${ns.bullishCount}):</b>`);
        buys.forEach(x => {
          const tp = x.tradePlan || {};
          lines.push(`• 🟢 <b>${esc(x.sym)}</b> (${x.masterScore}/100, ${x.confluenceCount}x) Rs ${x.ltp} | ${esc(x.primaryStrategy)}${tp.stopLoss ? ` • SL Rs ${tp.stopLoss}` : ''}${tp.target ? ` → T Rs ${tp.target}` : ''}`);
        });
      }
      if (sells.length) {
        lines.push(`\n🔴 <b>Bearish Supply / Avoid Warnings (${ns.bearishCount}):</b>`);
        sells.forEach(x => lines.push(`• ⚠️ <b>${esc(x.sym)}</b> (${x.masterScore}/100) Rs ${x.ltp} | ${esc(x.primaryStrategy)}`));
      }
      stratBlock = lines.join('\n');
    }

    const sendToAll = async (text, extra) => {
      for (const cid of targets) {
        await sendMessage(cid, text, extra).catch(() => {});
      }
    };

    await sendToAll(`🔔 <b>Daily Market &amp; Sector Update (${esc(reason)})</b>\n\n${mkt.text}${secBlock}${stratBlock}`, mkt.extra);
    // Automatically send the Daily "Which Stock to BUY & Why / Which Stock to SELL & Why" Brief!
    try {
      const brief = await buildDailyBuySellWhyPayload();
      if (brief.ok) {
        await sendToAll(brief.text, brief.extra);
      }
    } catch (e) {}
    // Automatically follow up with the Top 10 Brokers Daily Buy & Sell Report!
    try {
      const top10Rep = await buildTop10BrokersPayload();
      if (top10Rep.ok) {
        await sendToAll(`🔔 <b>Auto Post-Floorsheet Report (${esc(reason)})</b>\n\n${top10Rep.text}`, top10Rep.extra);
      }
    } catch (e) {}
    // Automatically follow up with MCP Quantitative Stock Scanner Picks (Top Buy & Sell Watch)!
    try {
      const sc = await localJson('/api/agent/scanner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'all', limit: 6, ai: '0' })
      }, 25000);
      const buyList = (sc?.scanData?.topBuy || []).slice(0, 6);
      const sellList = (sc?.scanData?.topSell || []).slice(0, 4);
      if (buyList.length || sellList.length) {
        const buysTxt = buyList.map((x, i) =>
          `${i + 1}. 🟢 <b>${esc(x.sym)}</b> Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) • Z=${x.zScore}σ • Flow <b>${x.top3BrokerNetFlowPct >= 0 ? '+' : ''}${x.top3BrokerNetFlowPct}%</b> • ${esc(x.signal || 'BUY')}`
        ).join('\n');
        const sellsTxt = sellList.map((x, i) =>
          `${i + 1}. 🔴 <b>${esc(x.sym)}</b> Rs ${x.ltp} (${x.pct >= 0 ? '+' : ''}${x.pct}%) • Z=${x.zScore}σ • ${esc(x.signal || 'SELL WATCH')}`
        ).join('\n');
        const top3 = buyList.slice(0, 3);
        const mcpKb = [];
        if (top3.length) {
          mcpKb.push(top3.map(x => ({ text: `📊 Chart ${x.sym}`, callback_data: `chart:${x.sym}` })));
          mcpKb.push(top3.map(x => ({ text: `🏛️ Fund ${x.sym}`, callback_data: `fundamental:${x.sym}` })));
          mcpKb.push(top3.map(x => ({ text: `🏦 Hold ${x.sym}`, callback_data: `holding:${x.sym}` })));
        }
        await sendToAll([
          `🎯 <b>AUTO MCP QUANTITATIVE PICKS (${esc(sc.sessionDate || '')})</b>`,
          ``,
          `<b>🟢 Top MCP Buy / Accumulation Picks:</b>`,
          buysTxt || 'No buy picks.',
          sellsTxt ? `\n<b>🔴 Overextended / Sell Watch:</b>\n${sellsTxt}` : '',
          `\n<i>Tap any top MCP pick below for Candlestick Chart, Fundamentals, or Broker Holding:</i>`
        ].filter(Boolean).join('\n'), mcpKb.length ? { reply_markup: { inline_keyboard: mcpKb } } : {});
      }
    } catch (e) {}
    // Automatically follow up with the #1 Backtest-Proven Winning Strategy Stock Pick!
    try {
      const w = await localJson('/api/agent/winning-trade?force=1', {}, 45000);
      if (w && w.ok && w.topPick) {
        const p = w.topPick, bt = p.backtest || {}, tp = p.tradePlan || {};
        await sendToAll([
          `🏆 <b>AUTO BACKTEST WINNING TRADE PICK (${esc(w.sessionDate)})</b>`,
          `📅 Data From: <b>${esc(p.dataFetchedFrom || w.systemSyncedFrom)} → ${esc(p.date)}</b> (${p.totalBarsFetched || 0} bars)`,
          `🥇 <b>${esc(p.sym)}</b> — <b>${esc(p.strategyName)}</b> (${esc(p.liveSignal)})`,
          `📊 Backtest: Win <b>${bt.winRatePct}%</b> | Net <b>${bt.netReturnPct >= 0 ? '+' : ''}${bt.netReturnPct}%</b> | PF ${bt.profitFactor} | Sharpe ${bt.sharpe}`,
          `💰 Entry: <b>Rs ${tp.entryPrice}</b> | 🎯 T1: <b>Rs ${tp.target1}</b> (${tp.riskReward}R) | 🛑 Stop: <b>Rs ${tp.stopLoss}</b> | Kelly Size: <b>${tp.positionSizePct}%</b>`,
          w.aiAgentThesis ? `\n🤖 <b>AI Agent (${esc(w.aiAgentModel || 'AI')}):</b>\n${esc(w.aiAgentThesis)}` : '',
          `\n<i>Tap below for full chart &amp; runner-ups, or send <code>/winner</code> anytime!</i>`
        ].filter(Boolean).join('\n'), {
          reply_markup: {
            inline_keyboard: [[
              { text: `🏆 Full Backtest Report`, callback_data: 'winner:' },
              { text: `📊 Chart ${p.sym}`, callback_data: `chart:${p.sym}` },
              { text: `🏦 Hold ${p.sym}`, callback_data: `holding:${p.sym}` }
            ]]
          }
        });
      }
    } catch (e) {}
    state.lastPushAt = new Date().toISOString();
    return { ok: true, pushedAt: state.lastPushAt, chatIds: targets };
  }

  function getStatus() {
    const cfg = loadConfig();
    return {
      ok: true,
      configured: !!cfg.token,
      hasChatId: !!cfg.chatId,
      chatId: cfg.chatId || '',
      watchlist: cfg.watchlist,
      enabled: !!cfg.enabled,
      autoPushAfterMarket: cfg.autoPushAfterMarket !== false,
      running: state.running,
      botUsername: state.botUsername,
      botFirstName: state.botFirstName,
      commandsHandled: state.commandsHandled,
      lastPollAt: state.lastPollAt,
      lastCommandAt: state.lastCommandAt,
      lastPushAt: state.lastPushAt,
      lastError: state.lastError
    };
  }

  return { loadConfig, saveConfig, start, stop, sendMessage, pushMarketUpdate, getStatus };
}

if (require.main === module) {
  const bot = createTelegramBotService({ port: process.env.PORT || 3000 });
  bot.start().then(r => {
    console.log('[Telegram Bot Standalone]', r);
  }).catch(err => {
    console.error('[Telegram Bot Standalone Error]', err.message);
    process.exit(1);
  });
}

module.exports = { createTelegramBotService };
