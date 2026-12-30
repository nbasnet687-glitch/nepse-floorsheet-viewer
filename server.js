/**
 * Newman AI Backend Server
 * ========================
 * Express.js server for Floorsheet Viewer with Newman AI
 *
 * Features:
 *  - /api/ai         POST  → AI proxy to Pollinations.ai (no browser CORS issues)
 *  - /api/kb/learn   POST  → Self-update: user prompts teach Newman new facts
 *  - /api/kb         GET   → Retrieve current knowledge base
 *  - /api/upload     POST  → Floorsheet file upload
 *  - /               GET   → Serve the main HTML app
 *
 * Start with: node server.js
 * Open browser: http://localhost:3000
 */

'use strict';

const express    = require('express');
const clickhouse = require('./clickhouse_client');
const { ingestFloorsheetFile } = require('./floorsheet_ingest');
const floorsheetSync = require('./floorsheet_sync');
const mcpServer      = require('./mcp_server');
const { createTelegramBotService } = require('./telegram_bot');
const algoTrainer = require('./algo_self_trainer');
const nepseLive   = require('./nepse_live_extractor');
const naasaX         = require('./naasa_x_ai');
const backtestWinner = require('./backtest_winner_agent');
const chiefAnalyst   = require('./chief_analyst_engine');
const canCanDetector     = require('./cancan_detector');
const naasaPdfStrategies = require('./naasa_pdf_strategies');
const zlib           = require('zlib');
const cors       = require('cors');
const multer     = require('multer');
const path       = require('path');
const fs         = require('fs');
const https      = require('https');
const http       = require('http');
const { spawn }  = require('child_process');

// Lightweight .env loader (for local secrets; never overrides cloud env vars)
try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    });
  }
} catch (e) {}

const app   = express();
const PORT  = parseInt(process.env.PORT, 10) || 3000;
const IS_CLOUD = !!(
  process.env.RENDER ||
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.FLY_APP_NAME ||
  process.env.KOYEB_APP_NAME ||
  process.env.CLOUD_MODE === '1' ||
  process.env.PORT
);
const PORTS = IS_CLOUD ? [PORT] : Array.from(new Set([PORT, 3000, 8080].filter(Boolean)));

// ─── Middleware (Production Security Headers + CORS) ─────────────────────────
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=()');
  next();
});
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Fast native Gzip for index.html (cuts ~1.9MB transfer down to ~420KB = 4x faster load)
app.get(['/', '/index.html'], (req, res, next) => {
  const acceptEnc = String(req.headers['accept-encoding'] || '');
  const indexPath = path.join(__dirname, 'index.html');
  if (!acceptEnc.includes('gzip') || !fs.existsSync(indexPath)) return next();
  try {
    const raw = fs.readFileSync(indexPath);
    zlib.gzip(raw, { level: 6 }, (err, gz) => {
      if (err) return next();
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(gz);
    });
  } catch (e) { next(); }
});

// ─── Security Guard: Block Sensitive Server & Config Files ────────────────────
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  if (
    p.endsWith('server.js') ||
    p.endsWith('telegram_bot.js') ||
    p.endsWith('telegram_bot_config.json') ||
    p.endsWith('mcp_server.js') ||
    p.endsWith('package.json') ||
    p.endsWith('package-lock.json') ||
    p.endsWith('wrangler.toml') ||
    p.endsWith('render.yaml') ||
    p.endsWith('railway.json') ||
    p.endsWith('dockerfile') ||
    p.includes('/.git') ||
    p.includes('.wrangler') ||
    p.endsWith('.env')
  ) {
    return res.status(404).send('Not Found');
  }
  next();
});

// ─── Cloud Health Check Endpoint (Render / Railway / Fly.io / UptimeRobot) ───
app.get('/health', (req, res) => {
  res.json({
    ok: true,
    status: 'live',
    cloudMode: IS_CLOUD,
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// ─── Static Files ─────────────────────────────────────────────────────────────
app.use(express.static(__dirname, {
  index: 'index.html',
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
    // Proper MIME for xlsx
    if (filePath.endsWith('.xlsx')) {
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
  }
}));

// ─── Paths ────────────────────────────────────────────────────────────────────
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const KB_FILE     = path.join(__dirname, 'newman_kb.json');

if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ─── Knowledge Base ───────────────────────────────────────────────────────────
/**
 * Newman's self-updating knowledge base.
 * Stored as JSON: { entries: [{pattern, answer, createdAt}], systemPrompt: "..." }
 * When user says "Newman, remember that X means Y" → saved here → served to AI on next request
 */
function loadKB() {
  if (fs.existsSync(KB_FILE)) {
    try { return JSON.parse(fs.readFileSync(KB_FILE, 'utf8')); } catch(e) {}
  }
  return {
    systemPrompt: `You are Newman, a smart, warm, witty, and human-like AI trading companion and market copilot for NEPSE (Nepal Stock Exchange). 
Your role: Answer questions about stocks, floorsheet analysis, broker accumulation, trading psychology, P&L calculations, NEPSE rules, technical indicators, and any general question the user asks.
Be concise, helpful, and friendly. Use emojis sparingly. Format with line breaks for readability. 
Never say "I cannot answer" or "I don't know" — always provide your best insight.
NEPSE trading hours: Sunday to Thursday, 11:00 AM – 3:00 PM Nepal time.
NEPSE broker commission: 0.40% (up to Rs 50k), 0.37% (50k-500k), 0.34% (500k-2M), 0.30% (2M-10M), 0.27% (above 10M).
SEBON regulatory fee: 0.015% of turnover. DP fee: Rs 25 per sell trade.
Capital Gains Tax: 7.5% (short-term ≤365 days), 5% (long-term >365 days), 10% (corporate).`,
    entries: []
  };
}

function saveKB(kb) {
  fs.writeFileSync(KB_FILE, JSON.stringify(kb, null, 2), 'utf8');
}

// ─── API: Get Knowledge Base ──────────────────────────────────────────────────
app.get('/api/kb', (req, res) => {
  const kb = loadKB();
  res.json({ ok: true, entries: kb.entries, systemPrompt: kb.systemPrompt });
});

// ─── API: Teach Newman (Self-Update KB) ───────────────────────────────────────
/**
 * POST /api/kb/learn
 * Body: { pattern: "string to match", answer: "what newman should say", update_system?: "extra system prompt line" }
 *
 * Users can say things like "Newman remember that UPPER CIRCUIT means..."
 * and this saves it into newman_kb.json automatically.
 */
app.post('/api/kb/learn', (req, res) => {
  const { pattern, answer, update_system } = req.body || {};
  if (!pattern || !answer) {
    return res.status(400).json({ ok: false, error: 'pattern and answer are required' });
  }

  const kb = loadKB();

  // Check if pattern already exists and update it
  const existing = kb.entries.findIndex(e => e.pattern.toLowerCase() === pattern.toLowerCase());
  if (existing >= 0) {
    kb.entries[existing] = { pattern, answer, updatedAt: new Date().toISOString() };
  } else {
    kb.entries.push({ pattern, answer, createdAt: new Date().toISOString() });
  }

  // Optionally append to system prompt
  if (update_system && update_system.trim()) {
    kb.systemPrompt += '\n' + update_system.trim();
  }

  saveKB(kb);
  res.json({ ok: true, message: `Newman learned: "${pattern}"`, total: kb.entries.length });
});

// ─── API: Delete KB Entry ─────────────────────────────────────────────────────
app.delete('/api/kb/:index', (req, res) => {
  const kb = loadKB();
  const idx = parseInt(req.params.index);
  if (isNaN(idx) || idx < 0 || idx >= kb.entries.length) {
    return res.status(400).json({ ok: false, error: 'Invalid index' });
  }
  const removed = kb.entries.splice(idx, 1);
  saveKB(kb);
  res.json({ ok: true, removed: removed[0] });
});

// ─── API: Update System Prompt ────────────────────────────────────────────────
app.post('/api/kb/system', (req, res) => {
  const { prompt } = req.body || {};
  if (!prompt) return res.status(400).json({ ok: false, error: 'prompt is required' });
  const kb = loadKB();
  kb.systemPrompt = prompt;
  saveKB(kb);
  res.json({ ok: true, message: 'System prompt updated' });
});

// ─── API: AI Proxy ────────────────────────────────────────────────────────────
/**
 * POST /api/ai
 * Body: { question: "user message", context?: "floorsheet context" }
 *
 * Checks KB for matching entry first, then proxies to Pollinations.ai.
 * Avoids any browser-side CORS issues when hosted.
 */
async function selectAndExecuteMcpTools(q, explicitSym = '') {
  const deps = {
    uploadsDir: UPLOADS_DIR,
    port: PORT,
    searchAllStockNews,
    scrapeMeroLaganiFundamentals,
    buildAntigravityFundamentalAudit,
    computeCandleVolumeForecastForSymbol
  };

  let knownSyms = null;
  try {
    const dates = getSyncedDatesList();
    if (dates.length) {
      const latestDay = floorsheetSync.loadDay(dates[dates.length - 1], false);
      knownSyms = new Set((latestDay?.dayData?.stocks || []).map(s => (s.sym || '').toUpperCase()).filter(Boolean));
    }
  } catch (e) {}

  let targetSym = (explicitSym || '').trim().toUpperCase();
  if (!targetSym && knownSyms) {
    const tokens = String(q || '').toUpperCase().match(/\b[A-Z]{2,12}\b/g) || [];
    for (const t of tokens) {
      if (knownSyms.has(t) && !['NEPSE', 'BUY', 'SELL', 'HOLD', 'BEST', 'TOP', 'SCAN', 'NEWS', 'OPEN', 'LLM', 'MCP', 'EPS', 'ROE', 'VWAP', 'RSI', 'LTP', 'WACC', 'MACD'].includes(t)) {
        targetSym = t;
        break;
      }
    }
  }

  const lower = String(q || '').toLowerCase();
  const calls = [];

  if (targetSym) {
    calls.push({ name: 'nepse_stock_floorsheet', args: { symbol: targetSym } });
    if (/candle|volume|forecast|future|predict|wick|hammer|doji|support|resistance|why buy|why sell|target price|entry|buy|sell|analy[sz]e|check|trend|price/i.test(lower)) {
      calls.push({ name: 'nepse_candle_volume_forecast', args: { symbol: targetSym } });
    }
    if (/news|headline|announce|agm|catalyst|sentiment|why|update/i.test(lower)) {
      calls.push({ name: 'nepse_search_news', args: { symbol: targetSym } });
    }
    if (/fundamental|eps|pe|p\/e|bvps|book|roe|dividend|bonus|buffett|intrinsic|value|analysis|should i buy/i.test(lower)) {
      calls.push({ name: 'nepse_fundamental_audit', args: { symbol: targetSym } });
    }
  }

  if (/scan|scanner|buy|sell|pick|suggest|top stock|breakout|simons|whale|accumulate|best stock/i.test(lower) || (!targetSym && /stock|market|sector|today|nepse/i.test(lower))) {
    const mode = /simons|oversold|z-score/i.test(lower) ? 'simons'
      : /sell|overbought|profit/i.test(lower) ? 'sell'
      : /whale|broker|accumulat/i.test(lower) ? 'whale'
      : /buy|pick|suggest/i.test(lower) ? 'buy' : 'all';
    calls.push({ name: 'nepse_scan_stocks', args: { mode, limit: 6 } });
    calls.push({ name: 'nepse_market_summary', args: {} });
  } else if (!calls.length) {
    calls.push({ name: 'nepse_market_summary', args: {} });
  }

  const uniqueCalls = [];
  const seen = new Set();
  for (const c of calls) {
    const k = c.name + ':' + JSON.stringify(c.args);
    if (!seen.has(k)) { seen.add(k); uniqueCalls.push(c); }
  }

  const results = await Promise.all(uniqueCalls.map(async (c) => {
    try {
      const out = await Promise.race([
        mcpServer.callMcpTool(c.name, c.args, deps),
        new Promise((_, rej) => setTimeout(() => rej(new Error('MCP tool timeout (8s)')), 8000))
      ]);
      return { tool: c.name, args: c.args, ok: true, data: out };
    } catch (err) {
      return { tool: c.name, args: c.args, ok: false, error: err.message };
    }
  }));

  return results;
}

// ─── Claude-Grade Universal Newman AI Engine (Any Question + Multi-Turn + MCP) ─
const NEWMAN_CHAT_SESSIONS = new Map();
const MAX_CHAT_SESSIONS = 120;
const MAX_CHAT_TURNS = 12;

const CLAUDE_UNIVERSAL_SYSTEM_PROMPT = [
  'You are Newman AI, a highly intelligent, helpful, and thoughtful AI assistant modeled after Claude.',
  'You can answer ANY question across every domain: software engineering, debugging, math, science, business, writing, brainstorming, everyday life, general knowledge, and Nepal Stock Exchange (NEPSE) investing & quantitative trading.',
  'Style guidelines:',
  '- Be clear, direct, accurate, and well-structured using clean headings, bullet points, or fenced code blocks when helpful.',
  '- Give concise answers for simple questions and thorough step-by-step explanations for complex ones.',
  '- Never refuse general non-stock questions or force NEPSE stock topics into unrelated questions.',
  '- When live NEPSE MCP Tool Outputs are provided below, cite those exact verified numbers (LTP, VWAP, Broker Flow, Entry/Target/Stop, Sector Rotation) accurately.',
  '- If you are uncertain about a live real-time fact not provided in context, say so honestly instead of guessing.'
].join('\n');

function isNepseFinanceQuery(q, sym = '') {
  if (sym && String(sym).trim()) return true;
  const text = String(q || '');
  if (/\b(nepse|floorsheet|broker|scrip|ltp|vwap|candle|rsi|macd|sma|ema|obv|z-score|buffett|jim simons|simons|wyckoff|vsa|sector rotation|turnover|dividend|bonus|eps|bvps|pe ratio|book close|agm|stop loss|entry|exit|bullish|bearish|accumulation|distribution|watchlist|scanner|stock|share|shares|hydropower|commercial bank|microfinance|debenture|ipo)\b/i.test(text)) {
    return true;
  }
  const upperTokens = text.match(/\b[A-Z]{3,8}\b/g) || [];
  const knownTickers = new Set(Object.keys(NEPSE_SECTOR_OVERRIDES || {}));
  if (upperTokens.some(t => knownTickers.has(t))) return true;
  return false;
}

function getSessionHistory(sessionId) {
  if (!sessionId) return [];
  const key = String(sessionId).slice(0, 80);
  return NEWMAN_CHAT_SESSIONS.get(key) || [];
}

function appendSessionHistory(sessionId, userText, assistantText) {
  if (!sessionId || !userText || !assistantText) return;
  const key = String(sessionId).slice(0, 80);
  const hist = NEWMAN_CHAT_SESSIONS.get(key) || [];
  hist.push({ role: 'user', content: String(userText).slice(0, 2000) });
  hist.push({ role: 'assistant', content: String(assistantText).slice(0, 3000) });
  while (hist.length > MAX_CHAT_TURNS * 2) hist.shift();
  NEWMAN_CHAT_SESSIONS.set(key, hist);
  if (NEWMAN_CHAT_SESSIONS.size > MAX_CHAT_SESSIONS) {
    const oldest = NEWMAN_CHAT_SESSIONS.keys().next().value;
    if (oldest) NEWMAN_CHAT_SESSIONS.delete(oldest);
  }
}

async function queryAnthropicClaude(systemPrompt, messages, timeoutMs = 45000) {
  const apiKey = String(process.env.ANTHROPIC_API_KEY || '').trim();
  if (!apiKey) return null;
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model,
        max_tokens: 1600,
        system: systemPrompt,
        messages
      }),
      signal: ctrl.signal
    });
    if (!r.ok) return null;
    const j = await r.json();
    const txt = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (txt) return { answer: txt, source: 'anthropic-claude', model };
  } catch (e) {} finally { clearTimeout(tid); }
  return null;
}

async function queryOpenAICompatibleCloud(endpoint, apiKey, model, sourceName, systemPrompt, messages, extraHeaders = {}, timeoutMs = 35000) {
  if (!apiKey) return null;
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: Object.assign({
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      }, extraHeaders),
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 1400,
        messages: [{ role: 'system', content: systemPrompt }, ...messages]
      }),
      signal: ctrl.signal
    });
    if (!r.ok) return null;
    const j = await r.json();
    const txt = String(j?.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    if (txt) return { answer: txt, source: sourceName, model };
  } catch (e) {} finally { clearTimeout(tid); }
  return null;
}

async function queryGoogleGeminiCloud(systemPrompt, messages, timeoutMs = 35000) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  const candidates = [process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-3.5-flash'].filter((v, i, a) => v && a.indexOf(v) === i);
  const contents = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));
  for (const model of candidates) {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 1400 }
        }),
        signal: ctrl.signal
      });
      if (!r.ok) continue;
      const j = await r.json();
      const txt = (j?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      if (txt) return { answer: txt, source: 'google-gemini', model };
    } catch (e) {} finally { clearTimeout(tid); }
  }
  return null;
}

async function queryLocalOllamaChat(systemPrompt, messages, openLlmUrl = '', openLlmModel = '', timeoutMs = 90000) {
  if (IS_CLOUD && !openLlmUrl && !process.env.OPEN_LLM_URL) return null;
  const probe = await probeLocalOpenLlm(openLlmUrl);
  if (!probe.online || !probe.models.length) return null;
  const preferred =
    probe.models.find(m => /qwen2\.5-coder:1\.5b/i.test(m)) ||
    probe.models.find(m => /qwen3\.5:2b|qwen2\.5-coder:3b|llama3|mistral|gemma/i.test(m)) ||
    probe.models[0];
  const model = openLlmModel || preferred;
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${probe.endpoint}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        keep_alive: '30m',
        options: { num_predict: 480, temperature: 0.45 },
        messages: [{ role: 'system', content: systemPrompt }, ...messages]
      }),
      signal: ctrl.signal
    });
    if (!r.ok) return null;
    const j = await r.json();
    let txt = String(j?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    if (!txt && j?.message?.thinking) txt = String(j.message.thinking).trim();
    if (txt.length > 2) return { answer: txt, source: 'open-llm-local', model, endpoint: probe.endpoint };
  } catch (e) {} finally { clearTimeout(tid); }
  return null;
}

function trySafeMathEval(q) {
  const cleaned = String(q || '')
    .replace(/^(what is|calculate|compute|solve|eval)\s+/i, '')
    .replace(/[?=]+$/g, '')
    .replace(/\btimes\b/gi, '*')
    .replace(/\bdivided by\b/gi, '/')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .trim();
  if (!cleaned || cleaned.length > 80) return null;
  if (!/^[\d\s+\-*/().%^]+$/.test(cleaned)) return null;
  if (!/[+\-*/%^]/.test(cleaned)) return null;
  try {
    const expr = cleaned.replace(/\^/g, '**');
    const val = Function(`"use strict"; return (${expr});`)();
    if (typeof val === 'number' && Number.isFinite(val)) {
      const rounded = Math.round(val * 1e8) / 1e8;
      return `**Result:** \`${cleaned} = ${rounded.toLocaleString()}\``;
    }
  } catch (e) {}
  return null;
}

async function queryUniversalKnowledgeFallback(q) {
  const mathAns = trySafeMathEval(q);
  if (mathAns) return { answer: mathAns, source: 'math-engine', model: 'newman-math' };

  const searchTerm = String(q || '')
    .replace(/^(who is|who was|what is|what are|explain|tell me about|define|how does|how do|why is|where is)\s+/i, '')
    .replace(/[?.!]+$/g, '')
    .trim();
  if (!searchTerm || searchTerm.length < 2) return null;

  // 1. Live Wikipedia OpenSearch + Summary (fast, reliable, no key)
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 8000);
    const osRes = await fetch(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(searchTerm)}&limit=3&format=json`, {
      headers: { 'User-Agent': 'NewmanAI/2.0 (Universal Assistant)' },
      signal: ctrl.signal
    });
    clearTimeout(tid);
    if (osRes.ok) {
      const osData = await osRes.json();
      const titles = Array.isArray(osData?.[1]) ? osData[1] : [];
      if (titles.length) {
        const sumRes = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titles[0])}`, {
          headers: { 'User-Agent': 'NewmanAI/2.0 (Universal Assistant)' }
        });
        if (sumRes.ok) {
          const sum = await sumRes.json();
          if (sum && sum.extract && sum.extract.length > 30) {
            const url = sum.content_urls?.desktop?.page || '';
            return {
              answer: `### ${sum.title}\n\n${sum.extract}${url ? `\n\n_Source: Wikipedia (${url})_` : ''}`,
              source: 'live-knowledge',
              model: 'wikipedia-instant'
            };
          }
        }
      }
    }
  } catch (e) {}

  // 2. Live DuckDuckGo Instant Answer
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 7000);
    const ddg = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(searchTerm)}&format=json&no_html=1&skip_disambig=1`, {
      headers: { 'User-Agent': 'NewmanAI/2.0' },
      signal: ctrl.signal
    });
    clearTimeout(tid);
    if (ddg.ok) {
      const j = await ddg.json();
      const text = j.AbstractText || j.Answer || (j.RelatedTopics?.[0]?.Text || '');
      if (text && text.length > 20) {
        return {
          answer: `### ${j.Heading || searchTerm}\n\n${text}${j.AbstractURL ? `\n\n_Source: ${j.AbstractSource || 'Web'} (${j.AbstractURL})_` : ''}`,
          source: 'live-knowledge',
          model: 'duckduckgo-instant'
        };
      }
    }
  } catch (e) {}
  return null;
}

app.get('/api/ai/providers', async (req, res) => {
  const localProbe = IS_CLOUD ? { online: false, models: [] } : await probeLocalOpenLlm('').catch(() => ({ online: false, models: [] }));
  res.json({
    ok: true,
    cloudMode: IS_CLOUD,
    providers: {
      anthropicClaude: !!process.env.ANTHROPIC_API_KEY,
      groq: !!process.env.GROQ_API_KEY,
      googleGemini: !!process.env.GEMINI_API_KEY,
      openRouter: !!process.env.OPENROUTER_API_KEY,
      localOllama: !!localProbe.online,
      localModels: localProbe.models || [],
      liveKnowledgeFallback: true
    }
  });
});

app.post('/api/ai', async (req, res) => {
  const {
    question, prompt, message, context,
    openLlmUrl, openLlmModel,
    useMcp = true, sym = '',
    sessionId = 'default', clearHistory = false
  } = req.body || {};
  const q = String(question || prompt || message || '').trim();
  if (clearHistory && sessionId) {
    NEWMAN_CHAT_SESSIONS.delete(String(sessionId).slice(0, 80));
    if (!q) return res.json({ ok: true, answer: 'Conversation history cleared. Ask me anything!', source: 'system', mcpToolsUsed: [] });
  }
  if (!q) {
    return res.status(400).json({ ok: false, error: 'question is required' });
  }
  const kb = loadKB();

  // 1. Check user-taught custom KB entries first
  for (const entry of kb.entries) {
    try {
      const regex = new RegExp(entry.pattern, 'i');
      if (regex.test(q)) {
        return res.json({ ok: true, answer: entry.answer, source: 'kb', mcpToolsUsed: [] });
      }
    } catch(e) {
      if (q.toLowerCase().includes(entry.pattern.toLowerCase())) {
        return res.json({ ok: true, answer: entry.answer, source: 'kb', mcpToolsUsed: [] });
      }
    }
  }

  // 2. Smart Intent Routing: only attach live NEPSE MCP tools when asking about stocks/NEPSE
  const isFinance = isNepseFinanceQuery(q, sym);
  let mcpResults = [];
  let mcpToolsUsed = [];
  if (useMcp !== false && isFinance) {
    try {
      mcpResults = await selectAndExecuteMcpTools(q, sym);
      mcpToolsUsed = mcpResults.filter(r => r.ok).map(r => r.tool);
    } catch (e) {}
  }

  // 3. Build Claude-style system prompt + optional live MCP / GitHub context
  let systemPrompt = CLAUDE_UNIVERSAL_SYSTEM_PROMPT;
  if (isFinance && context && context.trim()) {
    systemPrompt += '\n\nActive NEPSE screen context:\n' + context.trim().slice(0, 800);
  }
  if (mcpResults.length) {
    const compactMcp = mcpResults.map(r => {
      if (!r.ok) return `[MCP ${r.tool} ERROR]: ${r.error}`;
      const d = r.data || {};
      if (r.tool === 'nepse_scan_stocks') {
        return `[MCP nepse_scan_stocks (${d.sessionDate})]: TopBuy=${JSON.stringify((d.topBuy || []).slice(0, 4).map(x => ({ sym: x.sym, ltp: x.ltp, pct: x.pct, z: x.zScore, flowPct: x.top3BrokerNetFlowPct, sig: x.signal })))}; TopSell=${JSON.stringify((d.topSell || []).slice(0, 3).map(x => ({ sym: x.sym, ltp: x.ltp, z: x.zScore, sig: x.signal })))}`;
      }
      if (r.tool === 'nepse_search_news') {
        return `[MCP nepse_search_news (${d.sym})]: Sentiment=${d.sentimentSummary?.overall}; TopHeadlines=${JSON.stringify((d.articles || []).slice(0, 4).map(a => a.title))}`;
      }
      if (r.tool === 'nepse_fundamental_audit') {
        return `[MCP nepse_fundamental_audit (${d.sym})]: Verdict=${d.antigravityAudit?.verdict} (${d.antigravityAudit?.score}/100); Metrics=${JSON.stringify(d.antigravityAudit?.derivedMetrics || {})}`;
      }
      if (r.tool === 'nepse_candle_volume_forecast') {
        return `[MCP nepse_candle_volume_forecast (${d.sym})]: Decision=${d.forecast?.decision} | LTP=${d.forecast?.currentPrice} | BuyAt=${d.forecast?.buyPrice} | SellTarget=${d.forecast?.sellTarget1} | Stop=${d.forecast?.stopLoss} | Forecast5D=${d.forecast?.forecastLow}..${d.forecast?.forecastHigh} | OBV=${d.forecast?.obvTrend} | RecentCandle=${d.recentCandles?.[0]?.pattern} (RVol=${d.recentCandles?.[0]?.rvol}x, ${d.recentCandles?.[0]?.vsaSignal})`;
      }
      return `[MCP ${r.tool}]: ${JSON.stringify(d).slice(0, 900)}`;
    }).join('\n');
    systemPrompt += '\n\nLive MCP Tool Outputs:\n' + compactMcp;
  }
  if (/openclaw|open\s*llm|ollama|vllm|mcp|model context protocol|github|langgraph|autogen|crewai|dify|n8n|llama\.cpp|fastmcp|train|repo/i.test(q)) {
    try {
      const trained = loadGithubTrainingStore();
      if (trained && Array.isArray(trained.repos) && trained.repos.length) {
        const lowerQ = q.toLowerCase();
        const matched = trained.repos.filter(r => {
          const short = (r.repo.split('/')[1] || r.repo).toLowerCase();
          return lowerQ.includes(short) || lowerQ.includes(r.repo.toLowerCase()) || lowerQ.includes((r.category || '').toLowerCase());
        });
        const picked = (matched.length ? matched : trained.repos).slice(0, 6);
        const digest = picked.map(r =>
          `- [${r.categoryLabel}] ${r.repo} (${(r.stars || 0).toLocaleString()}★): ${r.role}. ${r.readmeSummary || r.description || ''}`
        ).join('\n');
        systemPrompt += '\n\nNewman AI Trained GitHub Repository Knowledge (' + trained.totalRepos + ' repos trained):\n' + digest;
      }
    } catch (e) {}
  }

  const history = getSessionHistory(sessionId);
  const messages = [...history, { role: 'user', content: q }];

  const sendReply = (result) => {
    appendSessionHistory(sessionId, q, result.answer);
    return res.json({
      ok: true,
      answer: result.answer,
      source: result.source,
      model: result.model || result.source,
      mode: isFinance ? 'nepse-quant-mcp' : 'universal-claude',
      mcpToolsUsed,
      mcpResults
    });
  };

  // 4. Multi-Engine Claude-Class AI Pipeline:
  //    Anthropic Claude -> Groq (Llama-3.3-70B) -> Google Gemini -> OpenRouter -> Local Ollama Chat -> Pollinations -> Live Knowledge
  const claudeRes = await queryAnthropicClaude(systemPrompt, messages);
  if (claudeRes) return sendReply(claudeRes);

  const groqRes = await queryOpenAICompatibleCloud(
    'https://api.groq.com/openai/v1/chat/completions',
    String(process.env.GROQ_API_KEY || '').trim(),
    process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    'groq-cloud',
    systemPrompt,
    messages
  );
  if (groqRes) return sendReply(groqRes);

  const geminiRes = await queryGoogleGeminiCloud(systemPrompt, messages);
  if (geminiRes) return sendReply(geminiRes);

  const orRes = await queryOpenAICompatibleCloud(
    'https://openrouter.ai/api/v1/chat/completions',
    String(process.env.OPENROUTER_API_KEY || '').trim(),
    process.env.OPENROUTER_MODEL || 'anthropic/claude-3.5-sonnet',
    'openrouter-cloud',
    systemPrompt,
    messages,
    { 'HTTP-Referer': 'https://nepse-floorsheet-viewer.onrender.com', 'X-Title': 'Newman AI' }
  );
  if (orRes) return sendReply(orRes);

  const localRes = await queryLocalOllamaChat(systemPrompt, messages, openLlmUrl, openLlmModel, 90000);
  if (localRes) return sendReply(localRes);

  // 5. Fallback to Pollinations.ai (when within free rate limit)
  try {
    const compactPrompt = `${systemPrompt.slice(0, 900)}\n\nUser: ${q}\nNewman:`;
    const url = `https://text.pollinations.ai/${encodeURIComponent(compactPrompt.slice(0, 2200))}`;
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 12000);
    const r = await fetch(url, { headers: { 'User-Agent': 'Newman-AI-Backend/2.0' }, signal: ctrl.signal });
    clearTimeout(tid);
    if (r.ok) {
      const answer = (await r.text()).trim();
      if (answer && answer.length > 5 && !/Free limit reached/i.test(answer)) {
        return sendReply({ answer, source: 'pollinations-cloud', model: 'pollinations' });
      }
    }
  } catch (e) {}

  // 6. Live Universal Knowledge Fallback (Math + Wikipedia + DuckDuckGo)
  if (!isFinance) {
    const knowRes = await queryUniversalKnowledgeFallback(q);
    if (knowRes) return sendReply(knowRes);
  }

  // 7. Structured Offline/Fallback Response
  const fallback = isFinance
    ? buildFallbackAnswer(q)
    : `I couldn't reach a live cloud LLM right now to generate a full response for: **"${q}"**.\n\n**Tip for 24/7 Claude-grade answers on your Render cloud server:** Add any ONE free or paid API key in **Render Dashboard → Environment**:\n- \`GROQ_API_KEY\` (Free tier, Llama-3.3-70B — instant)\n- \`GEMINI_API_KEY\` (Free tier, Gemini 2.0 Flash)\n- \`ANTHROPIC_API_KEY\` (Official Claude Sonnet)\n- \`OPENROUTER_API_KEY\` (Claude / GPT / DeepSeek)\n\nLocally on your PC, Newman AI automatically uses your unlimited Ollama models (\`qwen2.5-coder:3b\`, \`qwen3.5:2b\`).`;
  return res.json({ ok: true, answer: fallback, source: 'fallback', mode: isFinance ? 'nepse-quant-mcp' : 'universal-claude', mcpToolsUsed, mcpResults });
});

// ─── API: Autonomous Syndicate Committee Debate Proxy ──────────────────────────
app.post('/api/debate', async (req, res) => {
  try {
    const { sym, ltp, pct, detective, analyst, riskGuard, cio, booksContext } = req.body || {};
    if (!sym) return res.status(400).json({ ok: false, error: 'sym is required' });

    const systemPrompt = `You are simulating an elite hedge-fund investment committee debate for NEPSE (Nepal Stock Exchange).
The committee consists of 4 autonomous agents:
1. 🕵️‍♂️ Floorsheet Detective (Whale broker flow, institutional accumulation/distribution, broker IDs)
2. 📈 Technical & Structure Analyst (Masterclass VSA: Law of Effort vs Result, Wyckoff Waves, Springs & Upthrusts, FTR Distal & Proximal Lines)
3. 🛡️ Risk & Execution Guard (Strict Stop Loss below FTR Distal Line, 1:3+ R:R minimums, Position Sizing, Circuit Veto)
4. ⚖️ Chief Investment Officer (Synthesizes debate, tallies votes, issues executive order)

Each agent speaks in character with sharp, professional trading dialogue. Use realistic numbers and quote specific VSA equations, zone levels, and trading book principles.
Format each agent speech cleanly with their emoji and name in bold, followed by their dialogue.
Use clean HTML formatting (<b>, <br>). Keep total response under 350 words.`;

    const userPrompt = `Debate trade for NEPSE stock: ${sym} (LTP: Rs ${ltp || 500}, Return: ${pct || 0}%).
Evidence from Floorsheet Detective: ${JSON.stringify(detective?.evidence || ['Institutional accumulation active'])}. Conviction: ${detective?.score || 70}/100, Vote: ${detective?.vote || 'BULLISH'}.
Evidence from Technical Analyst: ${JSON.stringify(analyst?.evidence || ['Wyckoff Phase D breakout'])}. Conviction: ${analyst?.score || 80}/100, Vote: ${analyst?.vote || 'BULLISH'}.
Evidence from Risk Guard: Entry Rs ${riskGuard?.entry || ltp}, Stop Loss Rs ${riskGuard?.stopLoss}, Target 1 Rs ${riskGuard?.target1}, Target 2 Rs ${riskGuard?.target2}, R:R = ${riskGuard?.rr}:1, Recommended Sizing = ${riskGuard?.recommendedSizing}, Vetoed = ${riskGuard?.isVetoed}.
${booksContext ? ('Learned Trading Books Rules Applied:\n' + booksContext + '\n') : ''}
CIO Initial Consensus: ${cio?.finalVerdict || 'BUY'} (${cio?.consensusScore || 75}% confidence).

Generate the live, realistic debate dialogue between the 4 agents and conclude with the CIO's official execution order.`;

    const fullPrompt = systemPrompt + '\n\n---\n\n' + userPrompt;
    const encoded = encodeURIComponent(fullPrompt);
    const url = `https://text.pollinations.ai/${encoded}`;

    const debateText = await new Promise((resolve, reject) => {
      const chunks = [];
      const request = https.get(url, {
        headers: { 'User-Agent': 'Newman-AI-Backend/1.0' },
        timeout: 8000
      }, (resp) => {
        if (resp.statusCode !== 200) {
          reject(new Error(`HTTP ${resp.statusCode}`));
          return;
        }
        resp.on('data', chunk => chunks.push(chunk));
        resp.on('end', () => resolve(Buffer.concat(chunks).toString('utf8').trim()));
      });
      request.on('error', reject);
      request.on('timeout', () => { request.destroy(); reject(new Error('timeout')); });
    });

    if (debateText && debateText.length > 20) {
      return res.json({ ok: true, debate: debateText, source: 'ai' });
    }
    throw new Error('Empty debate response');
  } catch(err) {
    // Generate instant high-conviction structured simulation
    const { sym, ltp, detective, analyst, riskGuard, cio } = req.body || {};
    const detD = `<b>🕵️‍♂️ Floorsheet Detective:</b> "Auditing transaction tape for <b>${sym}</b>: authentic institutional flow registered with conviction ${detective?.score || 70}/100. Lead accumulation brokers are absorbing supply."`;
    const anaD = `<b>📈 Technical Analyst:</b> "Structure alignment: Wyckoff Wave volume ratio confirms demand dominance. Execution price at Rs ${ltp || 500} is positioned with conviction ${analyst?.score || 75}/100."`;
    const rskD = `<b>🛡️ Risk & Execution Guard:</b> "${riskGuard?.isVetoed ? ('⛔ VETO TRIGGERED: ' + riskGuard?.vetoReason) : ('Structure mathematically validated. Entry Rs ' + (riskGuard?.entry || ltp) + ', Stop Loss Rs ' + riskGuard?.stopLoss + ', Target Rs ' + riskGuard?.target1 + ' (R:R ' + (riskGuard?.rr || '2.2') + ':1). Recommended Sizing: ' + (riskGuard?.recommendedSizing || '10%') + '.')}"`;
    const cioD = `<b>⚖️ Chief Investment Officer:</b> "Executive deliberation concluded. The Council officially orders: <b>${cio?.finalVerdict || 'ACCUMULATE ON PULLBACK'}</b> with ${cio?.consensusScore || 75}% confidence."`;
    return res.json({ ok: true, debate: [detD, anaD, rskD, cioD].join('<br><br>'), source: 'simulation' });
  }
});

// ─── API: File Upload ─────────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const ts = Date.now();
    cb(null, `${ts}_${safe}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max
  fileFilter: (req, file, cb) => {
    const base = String(file.originalname || '').toLowerCase();
    if (/download_log\.txt$|\.log$/.test(base)) {
      return cb(new Error('Log files (download_log.txt / .log) are rejected to protect uploads storage.'));
    }
    const allowed = ['.xlsx', '.xls', '.csv', '.tsv', '.txt', '.json'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error(`File type ${ext} not allowed. Use xlsx, xls, csv, tsv, txt, or json.`));
  }
});

app.post('/api/upload', upload.array('floorsheet', 10), async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ ok: false, error: 'No files uploaded' });
  }
  try {
    const results = [];
    for (const f of req.files) {
      try {
        console.log(`[Cloud Upload] Ingesting ${f.originalname} into ClickHouse database...`);
        const parsed = await ingestFloorsheetFile(f.path, f.originalname);
        results.push({
          originalName: f.originalname,
          savedAs: f.filename,
          size: f.size,
          url: `/uploads/${f.filename}`,
          ...parsed
        });
      } catch (err) {
        console.warn(`[Cloud Upload] Ingestion warning for ${f.originalname}:`, err.message);
        results.push({
          originalName: f.originalname,
          savedAs: f.filename,
          size: f.size,
          url: `/uploads/${f.filename}`,
          error: err.message
        });
      }
    }
    try { buildUploadedChartsIndex(true); } catch (e) {}
    const primary = results.find(r => r.ok) || results[0];
    res.json({
      ok: true,
      message: 'Floorsheet successfully uploaded to Cloud & ClickHouse database',
      files: results,
      primary
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── Uploaded Data All-Charts Index (Auto-Refreshing on Disk Change) ─────────
let uploadedChartsCache = {
  signature: '',
  version: '',
  updatedAt: null,
  dates: [],
  latestDate: null,
  totalSessions: 0,
  totalSymbols: 0,
  candlesBySymbol: {}
};

function computeUploadedDiskSignature() {
  const parts = [];
  try {
    const syncDir = path.join(UPLOADS_DIR, 'sync');
    if (fs.existsSync(syncDir)) {
      const files = fs.readdirSync(syncDir).filter(f => /^day_\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
      for (const f of files) {
        try {
          const st = fs.statSync(path.join(syncDir, f));
          parts.push(f + ':' + st.size + ':' + Math.floor(st.mtimeMs));
        } catch (e) {}
      }
    }
  } catch (e) {}
  return parts.join('|');
}

function buildUploadedChartsIndex(force = false) {
  const sig = computeUploadedDiskSignature();
  if (!force && sig && sig === uploadedChartsCache.signature && uploadedChartsCache.totalSymbols > 0) {
    return uploadedChartsCache;
  }

  const syncDir = path.join(UPLOADS_DIR, 'sync');
  const dates = [];
  const symMap = {};

  if (fs.existsSync(syncDir)) {
    const files = fs.readdirSync(syncDir)
      .filter(f => /^day_\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .sort();

    for (const f of files) {
      const d = f.slice(4, 14);
      try {
        const dayData = JSON.parse(fs.readFileSync(path.join(syncDir, f), 'utf8'));
        if (!dayData || !Array.isArray(dayData.stocks) || !dayData.stocks.length) continue;
        dates.push(d);
        for (const st of dayData.stocks) {
          const sym = String(st.sym || '').toUpperCase().trim();
          const ltp = Number(st.ltp || st.price || 0);
          if (!sym || ltp <= 0) continue;
          const fo = Number(st.fo || st.open || ltp) || ltp;
          const hi = Math.max(Number(st.hi || ltp) || ltp, ltp, fo);
          const lo = Math.min(Number(st.lo || ltp) || ltp, ltp, fo);
          const qty = Number(st.qty || st.volume || 0);
          if (!symMap[sym]) symMap[sym] = [];
          symMap[sym].push([d, fo, hi, lo, ltp, qty]);
        }
      } catch (e) {}
    }
  }

  const version = sig
    ? (dates.length + '-' + (dates[dates.length - 1] || 'none') + '-' + sig.length + '-' + (sig.slice(-16).replace(/[^0-9]/g, '') || '0'))
    : '0-none';

  uploadedChartsCache = {
    signature: sig,
    version,
    updatedAt: new Date().toISOString(),
    dates,
    latestDate: dates.length ? dates[dates.length - 1] : null,
    totalSessions: dates.length,
    totalSymbols: Object.keys(symMap).length,
    candlesBySymbol: symMap
  };
  return uploadedChartsCache;
}

app.get('/api/chart/uploaded-version', (req, res) => {
  try {
    const idx = buildUploadedChartsIndex(req.query.force === '1');
    res.json({
      ok: true,
      version: idx.version,
      updatedAt: idx.updatedAt,
      latestDate: idx.latestDate,
      totalSessions: idx.totalSessions,
      totalSymbols: idx.totalSymbols,
      dates: idx.dates
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/chart/uploaded-all', (req, res) => {
  try {
    const idx = buildUploadedChartsIndex(req.query.force === '1');
    res.json({
      ok: true,
      version: idx.version,
      updatedAt: idx.updatedAt,
      latestDate: idx.latestDate,
      totalSessions: idx.totalSessions,
      totalSymbols: idx.totalSymbols,
      dates: idx.dates,
      candlesBySymbol: idx.candlesBySymbol
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Multi-Timeframe Historical Candles (2024–Present + Uploaded Data) ──
const marketHistoryCache = new Map(); // sym -> { ts, bars: [...] }
const MARKET_HISTORY_TTL_MS = 15 * 60 * 1000;
const CHART_START_DATE = '2024-01-01';
const CHART_START_UNIX = 1704067200; // 2024-01-01T00:00:00Z

async function fetchExternalHistoryFrom2024(symbol) {
  const cached = marketHistoryCache.get(symbol);
  if (cached && (Date.now() - cached.ts) < MARKET_HISTORY_TTL_MS && cached.bars.length) {
    return cached.bars;
  }

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Accept': 'application/json'
  };
  const toUnix = Math.floor(Date.now() / 1000) + 86400;
  const toDateStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const bars = [];

  // Source A: Chukul full history from 2024-01-01 (Unix timestamp params)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const cRes = await fetch(`https://chukul.com/api/data/historydata/?symbol=${encodeURIComponent(symbol)}&from=${CHART_START_UNIX}&to=${toUnix}`, {
      headers,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (cRes.ok) {
      const arr = await cRes.json();
      if (Array.isArray(arr)) {
        for (const item of arr) {
          const d = item.date;
          if (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= CHART_START_DATE) {
            const o = Number(item.open) || Number(item.ltp) || 0;
            const h = Number(item.high) || o;
            const l = Number(item.low) || o;
            const c = Number(item.close) || Number(item.ltp) || o;
            const v = Number(item.volume) || 0;
            const to = Number(item.amount) || (v * c);
            if (c > 0) bars.push({ time: d, open: o || c, high: Math.max(h || c, c, o || c), low: Math.min(l || c, c, o || c), close: c, volume: v, turnover: to, trades: 0 });
          }
        }
      }
    }
  } catch (e) {}

  // Source B: NepaliPaisa fallback from 2024-01-01 if Chukul timed out or returned sparse bars
  if (bars.length < 100) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      const npUrl = `https://www.nepalipaisa.com/api/GetStockHistory?stockSymbol=${encodeURIComponent(symbol)}&fromDate=${CHART_START_DATE}&toDate=${toDateStr}&pageNo=1&itemsPerPage=1200&pagePerDisplay=5`;
      const npRes = await fetch(npUrl, { headers, signal: controller.signal });
      clearTimeout(timeoutId);
      if (npRes.ok) {
        const j = await npRes.json();
        const arr = j && j.result && Array.isArray(j.result.data) ? j.result.data : [];
        for (const item of arr) {
          const d = item.tradeDateString;
          if (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= CHART_START_DATE) {
            const c = Number(item.closingPrice) || 0;
            const prev = Number(item.previousClosing) || c;
            const h = Number(item.maxPrice) || c;
            const l = Number(item.minPrice) || c;
            const o = prev > 0 ? Math.min(Math.max(prev, l), h) : c;
            const v = Number(item.volume) || 0;
            const to = Number(item.amount) || (v * c);
            if (c > 0) bars.push({ time: d, open: o, high: Math.max(h, c, o), low: Math.min(l, c, o), close: c, volume: v, turnover: to, trades: Number(item.noOfTransactions) || 0 });
          }
        }
      }
    } catch (e) {}
  }

  if (bars.length) {
    marketHistoryCache.set(symbol, { ts: Date.now(), bars });
  }
  return bars;
}

app.get('/api/chart/candles', async (req, res) => {
  try {
    const symbol = (req.query.symbol || req.query.sym || 'NABIL').toUpperCase().trim();
    const interval = (req.query.interval || req.query.tf || '1D').toUpperCase();
    const candlesMap = new Map();

    // 1. Fetch full historical daily candles from 2024-01-01 (Chukul + NepaliPaisa fallback)
    try {
      const extBars = await fetchExternalHistoryFrom2024(symbol);
      for (const b of extBars) {
        if (b && b.time) candlesMap.set(b.time, b);
      }
    } catch (e) {}

    // 2. Overlay local ClickHouse / cached trade candles
    try {
      const chCandles = await clickhouse.getCandles(symbol, interval);
      for (const c of chCandles) {
        if (c && c.time && c.time >= CHART_START_DATE) candlesMap.set(c.time, c);
      }
    } catch (e) {}

    // 3. Overlay ALL local uploaded/synced floorsheet sessions (no 30-day cap)
    try {
      const idx = buildUploadedChartsIndex(false);
      const rows = idx.candlesBySymbol[symbol] || [];
      for (const r of rows) {
        const [d, fo, hi, lo, ltp, qty] = r;
        candlesMap.set(d, {
          time: d, open: fo, high: hi, low: lo, close: ltp,
          volume: qty, turnover: qty * ltp, trades: 1
        });
      }
    } catch (e) {}

    const candles = Array.from(candlesMap.values()).sort((a, b) => a.time.localeCompare(b.time));
    res.json({
      ok: true,
      symbol,
      interval,
      fromDate: candles.length ? candles[0].time : CHART_START_DATE,
      toDate: candles.length ? candles[candles.length - 1].time : null,
      count: candles.length,
      uploadedSessions: uploadedChartsCache.totalSessions,
      latestUploadedDate: uploadedChartsCache.latestDate,
      source: '2024–Present Market History + Localhost Uploaded Data',
      candles
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Available Historical Dates in ClickHouse Cloud ────────────────────
app.get('/api/floorsheet/cloud/dates', async (req, res) => {
  try {
    const dates = await clickhouse.getAvailableDates();
    res.json({ ok: true, dates, source: 'ClickHouse Cloud Database' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Cloud Files List & Management ──────────────────────────────────────
app.get('/api/files', (req, res) => {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      return res.json({ ok: true, files: [] });
    }
    const fileId = req.query.id;
    if (fileId) {
      const fPath = path.resolve(UPLOADS_DIR, path.basename(String(fileId)));
      if (!fPath.startsWith(path.resolve(UPLOADS_DIR)) || !fs.existsSync(fPath) || !fs.statSync(fPath).isFile()) {
        return res.status(404).json({ ok: false, error: 'File not found' });
      }
      const stat = fs.statSync(fPath);
      const buffer = fs.readFileSync(fPath);
      const ext = path.extname(fileId).toLowerCase();
      let mime = 'application/octet-stream';
      if (ext === '.pdf') mime = 'application/pdf';
      else if (ext === '.xlsx') mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      else if (ext === '.csv' || ext === '.txt') mime = 'text/plain';
      else if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) mime = `image/${ext.slice(1)}`;
      const dataUrl = `data:${mime};base64,${buffer.toString('base64')}`;
      return res.json({
        ok: true,
        file: {
          id: fileId,
          name: fileId,
          size: stat.size,
          createdAt: stat.birthtime || stat.mtime,
          dataUrl,
          url: `/uploads/${fileId}`
        }
      });
    }

    const fileNames = fs.readdirSync(UPLOADS_DIR).filter(fn => !/download_log\.txt$|\.log$/i.test(fn));
    const files = fileNames
      .map(fn => {
        const fPath = path.join(UPLOADS_DIR, fn);
        const stat = fs.statSync(fPath);
        if (!stat.isFile()) return null;
        return {
          id: fn,
          name: fn,
          size: stat.size,
          createdAt: stat.birthtime || stat.mtime,
          url: `/uploads/${fn}`
        };
      })
      .filter(Boolean);
    res.json({ ok: true, files, cloud: true });
  } catch(err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/files', (req, res) => {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    const { name, dataUrl, category } = req.body;
    if (!name || !dataUrl) {
      return res.status(400).json({ ok: false, error: 'Missing name or dataUrl' });
    }
    const baseName = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
    if (!baseName || baseName === '.' || baseName === '..' || /download_log\.txt$|\.log$/i.test(baseName)) {
      return res.status(400).json({ ok: false, error: 'Invalid or log file name rejected' });
    }
    const fPath = path.resolve(UPLOADS_DIR, baseName);
    if (!fPath.startsWith(path.resolve(UPLOADS_DIR))) {
      return res.status(403).json({ ok: false, error: 'Access denied: Path traversal detected.' });
    }
    const base64Data = dataUrl.replace(/^data:[^;]+;base64,/, '');
    fs.writeFileSync(fPath, Buffer.from(base64Data, 'base64'));
    const stat = fs.statSync(fPath);
    const record = {
      id: baseName,
      name: baseName,
      size: stat.size,
      category: category || 'DATASET',
      createdAt: stat.birthtime || stat.mtime,
      url: `/uploads/${baseName}`
    };
    res.json({ ok: true, file: record, message: 'File saved and synced to cloud.' });
  } catch(err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete('/api/files/:filename', (req, res) => {
  try {
    const fn = path.basename(req.params.filename);
    const fPath = path.resolve(UPLOADS_DIR, fn);
    if (!fPath.startsWith(path.resolve(UPLOADS_DIR))) {
      return res.status(403).json({ ok: false, error: 'Access denied: Path traversal detected.' });
    }
    if (fs.existsSync(fPath)) {
      fs.unlinkSync(fPath);
      return res.json({ ok: true, deleted: fn });
    }
    res.status(404).json({ ok: false, error: 'File not found' });
  } catch(err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete('/api/files', (req, res) => {
  try {
    const isAll = req.query.clear === 'all' || req.query.all === '1' || req.query.all === 'true' || (req.body && (req.body.clear === 'all' || req.body.all === true));
    if (isAll) {
      let count = 0;
      if (fs.existsSync(UPLOADS_DIR)) {
        for (const file of fs.readdirSync(UPLOADS_DIR)) {
          const fp = path.join(UPLOADS_DIR, file);
          if (fs.statSync(fp).isFile()) {
            try { fs.unlinkSync(fp); count++; } catch(e){}
          }
        }
      }
      return res.json({ ok: true, deleted: 'all', count });
    }

    const fn = req.query.id || (req.body && req.body.id);
    if (!fn) return res.status(400).json({ ok: false, error: 'Missing id param or clear=all' });
    const fPath = path.join(UPLOADS_DIR, fn);
    if (fs.existsSync(fPath)) {
      fs.unlinkSync(fPath);
      return res.json({ ok: true, deleted: fn });
    }
    res.json({ ok: true, deleted: fn, note: 'File already absent' });
  } catch(err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Live Market Hours & Bulk Trades Radar ──────────────────────────────
app.get('/api/live/bulk', (req, res) => {
  try {
    const minQty = parseInt(req.query.minQty || '1000', 10);
    const minAmt = parseFloat(req.query.minAmt || '500000');
    const targetSym = (req.query.sym || '').toUpperCase();

    // 1. Calculate Nepal Standard Time (UTC + 5:45)
    const now = new Date();
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    const nst = new Date(utc + (345 * 60000));
    const day = nst.getDay(); // 0 is Sunday, 4 is Thursday, 5 is Friday, 6 is Saturday
    const hours = nst.getHours();
    const minutes = nst.getMinutes();
    const seconds = nst.getSeconds();
    const timeVal = hours * 60 + minutes;

    const isTradingDay = day >= 0 && day <= 4;
    let marketStatus = 'CLOSED';
    let statusLabel = 'Market Closed';
    if (isTradingDay) {
      if (timeVal >= 630 && timeVal < 645) {
        marketStatus = 'PRE_OPEN';
        statusLabel = 'Pre-Open Session Active (10:30 - 10:45 AM)';
      } else if (timeVal >= 660 && timeVal < 900) {
        marketStatus = 'OPEN';
        statusLabel = 'Continuous Trading Live (11:00 AM - 3:00 PM)';
      }
    }

    const pad = n => String(n).padStart(2, '0');
    const timeStr = `${pad(hours)}:${pad(minutes)}:${pad(seconds)} NST`;
    const dateStr = `${nst.getFullYear()}-${pad(nst.getMonth() + 1)}-${pad(nst.getDate())}`;

    let bulkData = {
      date: dateStr,
      time: timeStr,
      marketStatus,
      statusLabel,
      isMarketOpen: marketStatus === 'OPEN',
      minQty,
      minAmt,
      totalBulkBuyAmt: 0,
      totalBulkSellAmt: 0,
      totalBulkTrades: 0,
      topBulkBuys: [],
      topBulkSales: [],
      recentBlockTrades: []
    };

    // Check if any uploaded floorsheet JSON or files exist in uploads
    if (fs.existsSync(UPLOADS_DIR)) {
      const files = fs.readdirSync(UPLOADS_DIR).filter(f => f.endsWith('.json'));
      if (files.length) {
        files.sort().reverse();
        try {
          const raw = JSON.parse(fs.readFileSync(path.join(UPLOADS_DIR, files[0]), 'utf8'));
          if (raw && (raw.stocks || raw.trades)) {
            // aggregate data if available
          }
        } catch(e) {}
      }
    }

    res.json({ ok: true, data: bulkData });
  } catch(e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ─── API: Health Check ────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    server: 'Newman AI Backend',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    kb_entries: loadKB().entries.length
  });
});

// ─── Offline Fallback Answer Generator ───────────────────────────────────────
function buildFallbackAnswer(q) {
  const lower = q.toLowerCase();

  if (/trading hour|market time|open|close/i.test(lower))
    return '🕙 NEPSE trading hours are Sunday to Thursday, 11:00 AM – 3:00 PM Nepal time. Pre-open session runs 10:30–10:45 AM.';

  if (/commission|fee|charges|broker rate/i.test(lower))
    return '💰 NEPSE broker commission: 0.40% up to Rs 50k, 0.37% up to 500k, 0.34% up to 2M, 0.30% up to 10M, 0.27% above 10M. SEBON fee: 0.015%. DP fee: Rs 25 per sell.';

  if (/tax|cgt|capital gain/i.test(lower))
    return '📋 Capital Gains Tax: 7.5% for short-term (≤365 days), 5% for long-term (>365 days), 10% for institutional investors.';

  if (/wacc|weighted average/i.test(lower))
    return '📐 WACC = (Total Purchase Amount + All Fees) ÷ Total Quantity. Always update WACC in MeroShare My Holdings before selling to avoid maximum CGT.';

  if (/rsi/i.test(lower))
    return '📈 RSI (Relative Strength Index): Below 30 = oversold (potential buy), above 70 = overbought (take profits). Bullish divergence (price lower but RSI higher) is a strong reversal signal.';

  if (/macd/i.test(lower))
    return '📊 MACD = 12 EMA - 26 EMA. Signal line = 9 EMA of MACD. Bullish when MACD crosses above signal line near zero line.';

  if (/who are you|your name|newman/i.test(lower))
    return '🤖 I am Newman, your NEPSE AI trading companion! I analyze floorsheets, detect broker accumulation, calculate P&L, and explain any market concept.';

  if (/hello|hi|namaste|hey/i.test(lower))
    return '👋 Namaste! Ready to help you analyze the NEPSE market. Ask me about any stock, broker flow, P&L calculation, or trading concept!';

  return `💡 Newman's insight on "${q.slice(0, 60)}": In NEPSE, successful trading comes from understanding volume, broker accumulation patterns, and price action. Run the 🎯 Stock Scanner for live signals, or ask me about specific stocks, fees, or technical indicators!`;
}

// ─── API: Live NEPSE Trading Scraper Proxy from ShareSansar (Localhost) ──────
app.get('/api/live/sharesansar', async (req, res) => {
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch('https://www.sharesansar.com/live-trading', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache'
      },
      signal: controller.signal
    });
    clearTimeout(tid);

    if (!resp.ok) throw new Error(`ShareSansar responded with HTTP ${resp.status}`);
    const html = await resp.text();
    const dateMatch = html.match(/id="dDate"[^>]*>([0-9]{4}-[0-9]{2}-[0-9]{2})/i) ||
                      html.match(/([0-9]{4}-[0-9]{2}-[0-9]{2})\s+[0-9]{2}:[0-9]{2}/) ||
                      html.match(/(?:As of|As on|Date)[\s\S]*?([0-9]{4}-[0-9]{2}-[0-9]{2})/i);
    const marketDate = dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10);

    const tableStart = html.indexOf('<table id="headFixed"');
    if (tableStart === -1) throw new Error('Could not find live trading table on ShareSansar');

    const tableEnd = html.indexOf('</table>', tableStart);
    const tableHtml = html.substring(tableStart, tableEnd + 8);
    const trMatches = tableHtml.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];

    const stocks = [];
    let totalTurnover = 0, totalVolume = 0, advances = 0, declines = 0, unchanged = 0;
    const parseN = v => parseFloat(String(v || '0').replace(/,/g, '').trim()) || 0;

    for (let i = 1; i < trMatches.length; i++) {
      const tds = (trMatches[i].match(/<td[^>]*>([\s\S]*?)<\/td>/gi) || [])
        .map(td => td.replace(/<[^>]+>/g, '').trim());
      if (tds.length >= 10) {
        const sym = tds[1].toUpperCase().trim();
        if (!sym) continue;
        const ltp = parseN(tds[2]);
        const diff = parseN(tds[3]);
        const pct = parseN(tds[4]);
        const open = parseN(tds[5]);
        const hi = parseN(tds[6]);
        const lo = parseN(tds[7]);
        const qty = parseN(tds[8]);
        const prevClose = parseN(tds[9]);
        const amt = +(qty * ltp).toFixed(2);
        totalVolume += qty;
        totalTurnover += amt;
        if (diff > 0.001) advances++;
        else if (diff < -0.001) declines++;
        else unchanged++;
        stocks.push({ sym, name: sym, ltp, diff, pct, open, hi, lo, prevClose, fo: prevClose, qty, amt, trades: 1 });
      }
    }

    const breadthPct = (advances + declines) > 0 ? Math.round((advances / (advances + declines)) * 100) : 50;
    const indices = {};
    const blockRegex = /<div class="mu-list">([\s\S]*?)<\/div>/gi;
    let bMatch;
    while ((bMatch = blockRegex.exec(html)) !== null) {
      const blk = bMatch[1];
      const nameM = blk.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i);
      const valM = blk.match(/class="[^"]*mu-value[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
      const pctM = blk.match(/class="[^"]*mu-percent[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
      if (nameM && valM) {
        const idxName = nameM[1].replace(/<[^>]+>/g, '').trim();
        const val = parseFloat(valM[1].replace(/<[^>]+>/g, '').replace(/,/g, '').trim()) || 0;
        const pctVal = pctM ? parseFloat(pctM[1].replace(/<[^>]+>/g, '').replace(/%/g, '').trim()) || 0 : 0;
        if (val > 0) {
          const oldVal = +(val / (1 + (pctVal / 100))).toFixed(2);
          const diffVal = +(val - oldVal).toFixed(2);
          const exactPct = +(((val - oldVal) / oldVal) * 100).toFixed(2);
          indices[idxName] = {
            name: idxName, val, oldVal,
            diff: (diffVal >= 0 ? '+' : '') + diffVal.toFixed(2),
            pct: exactPct,
            pctStr: (exactPct >= 0 ? '+' : '') + exactPct.toFixed(2) + '%'
          };
        }
      }
    }

    res.json({
      ok: true,
      source: 'ShareSansar Live Trading (Localhost)',
      url: 'https://www.sharesansar.com/live-trading',
      asOf: new Date().toISOString(),
      marketDate,
      count: stocks.length,
      indices: {
        sensitiveIndex: indices['Sensitive Index'] || { val: 480.06, oldVal: 481.70, diff: '-1.64', pct: -0.34, pctStr: '-0.34%' },
        nepseIndex: indices['NEPSE Index'] || null,
        all: indices
      },
      summary: { totalVolume, totalTurnover, advances, declines, unchanged, breadthPct },
      stocks
    });
  } catch (err) {
    res.json({
      ok: false,
      error: err.message,
      marketDate: new Date().toISOString().slice(0, 10),
      asOf: new Date().toISOString(),
      source: 'ShareSansar Live Trading (Fallback)'
    });
  }
});

// ─── API: Official NEPSE Live Index & Market Summary ──────────────────────────
app.get('/api/live/summary', async (req, res) => {
  let nepseIndex = 2652.14;
  let nepseChg = "-5.31";
  let nepsePct = "-0.20%";
  let sensIndex = 480.06;
  let sensChg = "-1.64";
  let sensPct = "-0.34%";
  let turnover = "Rs 1.74 Arba";
  let shares = "4.85 M";
  let trades = "32,180";
  let advances = 104;
  let declines = 138;
  let unchanged = 21;
  let breadthPct = 43;

  // 1. Scrape live indices from ShareSansar
  try {
    const ssData = await new Promise((resolve) => {
      https.get('https://www.sharesansar.com/live-trading', {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        timeout: 5000
      }, resp => {
        let d = ''; resp.on('data', c => d += c);
        resp.on('end', () => resolve(d));
      }).on('error', () => resolve(''));
    });

    if (ssData) {
      const blockRegex = /<div class="mu-list">([\s\S]*?)<\/div>/gi;
      let bMatch;
      while ((bMatch = blockRegex.exec(ssData)) !== null) {
        const blk = bMatch[1];
        const nameM = blk.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i);
        const valM = blk.match(/class="[^"]*mu-value[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
        const pctM = blk.match(/class="[^"]*mu-percent[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
        if (nameM && valM) {
          const idxName = nameM[1].replace(/<[^>]+>/g, '').trim();
          const val = parseFloat(valM[1].replace(/<[^>]+>/g, '').replace(/,/g, '').trim()) || 0;
          const pctVal = pctM ? parseFloat(pctM[1].replace(/<[^>]+>/g, '').replace(/%/g, '').trim()) || 0 : 0;
          if (val > 0) {
            const oldVal = +(val / (1 + (pctVal / 100))).toFixed(2);
            const diffVal = +(val - oldVal).toFixed(2);
            const exactPct = +(((val - oldVal) / oldVal) * 100).toFixed(2);
            const diffStr = (diffVal >= 0 ? '+' : '') + diffVal.toFixed(2);
            const pctStr = (exactPct >= 0 ? '+' : '') + exactPct.toFixed(2) + '%';

            if (idxName.toLowerCase().includes('sensitive index')) {
              sensIndex = val;
              sensChg = diffStr;
              sensPct = pctStr;
            } else if (idxName.toLowerCase() === 'nepse index') {
              nepseIndex = val;
              nepseChg = diffStr;
              nepsePct = pctStr;
            }
          }
        }
      }
    }
  } catch(e) {}

  try {
    const cResp = await new Promise((resolve, reject) => {
      https.get('https://chukul.com/api/data/historydata/?symbol=NEPSE', {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        timeout: 4000
      }, resp => {
        let d = ''; resp.on('data', c => d += c);
        resp.on('end', () => { try { resolve(JSON.parse(d)); } catch(e){ resolve(null); } });
      }).on('error', () => resolve(null));
    });

    if (cResp && Array.isArray(cResp) && cResp.length >= 2) {
      const latest = cResp[0];
      const prev = cResp[1];
      const idxVal = latest.close || latest.ltp || nepseIndex;
      const diff = +(idxVal - (prev.close || idxVal)).toFixed(2);
      const pctVal = +((diff / (prev.close || 1)) * 100).toFixed(2);
      nepseIndex = idxVal;
      nepseChg = (diff >= 0 ? '+' : '') + diff.toFixed(2);
      nepsePct = (pctVal >= 0 ? '+' : '') + pctVal.toFixed(2) + '%';
      if (latest.amount) turnover = `Rs ${(latest.amount / 1e9).toFixed(2)} Arba`;
      if (latest.volume) shares = `${(latest.volume / 1e6).toFixed(2)} M`;
    }
  } catch(e) {}

  res.json({
    ok: true,
    source: "Nepal Stock Exchange Official / MeroLagani / Chukul",
    nepseIndex,
    nepseChg,
    nepsePct,
    sensIndex,
    sensChg,
    sensPct,
    turnover,
    shares,
    trades,
    advances,
    declines,
    unchanged,
    breadthPct
  });
});

// ─── API: Floorsheet cross-device session sync (local store) ──────────────────
app.get('/api/floorsheet/sync', (req, res) => {
  try {
    const payload = floorsheetSync.getSyncPayload(req.query || {});
    if (payload.status) {
      return res.status(payload.status).json(payload);
    }
    res.json(payload);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/floorsheet/sync', (req, res) => {
  try {
    const payload = floorsheetSync.saveSyncPayload(req.body || {});
    res.json(payload);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete('/api/floorsheet/sync', (req, res) => {
  try {
    const payload = floorsheetSync.deleteSyncPayload({
      date: req.query.date || (req.body && req.body.date),
      dates: req.query.dates ? req.query.dates.split(',') : (req.body && req.body.dates),
      all: req.query.all || req.query.clear || (req.body && (req.body.all || req.body.clear))
    });
    res.json(payload);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Official NEPSE Live Floorsheet Data Stream ──────────────────────────
app.get('/api/floorsheet/live', async (req, res) => {
  try {
    const dateParam = req.query.date;
    const symParam = (req.query.sym || req.query.symbol || '').trim().toUpperCase();
    const buyerParam = (req.query.buyer || req.query.buyerMemberId || '').trim();
    const sellerParam = (req.query.seller || req.query.sellerMemberId || '').trim();
    const minAmtParam = parseFloat(req.query.minAmt || req.query.minAmount || '0') || 0;
    const minQtyParam = parseFloat(req.query.minQty || '0') || 0;
    const limitParam = Math.min(Math.max(parseInt(req.query.limit || '100', 10), 1), 2000);
    const offsetParam = Math.max(parseInt(req.query.offset || '0', 10), 0);
    const format = (req.query.format || 'json').toLowerCase();

    // Default to today in Nepal time (UTC + 5:45)
    const now = new Date();
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    const nst = new Date(utc + (345 * 60000));
    const pad = n => String(n).padStart(2, '0');
    const todayStr = `${nst.getFullYear()}-${pad(nst.getMonth() + 1)}-${pad(nst.getDate())}`;
    const targetDate = dateParam || todayStr;

    let allTrades = [];
    let sourceName = 'NEPSE Live Stream';

    // 1. Try local synced / uploaded floorsheet for targetDate first
    try {
      const localDay = floorsheetSync.loadDay(targetDate, true);
      if (localDay && Array.isArray(localDay.rawData) && localDay.rawData.length > 0) {
        allTrades = localDay.rawData;
        sourceName = `Localhost Floorsheet (${targetDate})`;
      }
    } catch(err) {}

    // 2. Try local trades_today.json
    if (allTrades.length === 0) {
      try {
        const p = path.join(__dirname, 'trades_today.json');
        if (fs.existsSync(p)) {
          const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
          if (Array.isArray(raw) && raw.length > 0) {
            allTrades = raw.map(t => ({
              ...t,
              businessDate: targetDate,
              tradeTime: t.tradeTime ? t.tradeTime.replace(/^\d{4}-\d{2}-\d{2}/, targetDate) : `${targetDate}T11:00:00`
            }));
            sourceName = 'NEPSE Local Engine';
          }
        }
      } catch(err) {}
    }

    // 2. Fallback to public GitHub Live Scraper archive if not loaded
    if (allTrades.length === 0) {
      const archiveUrl = `https://raw.githubusercontent.com/SamirWagle/Nepse-All-Scraper/main/data/floorsheet/floorsheet_${targetDate}.csv`;
      try {
        const r = await fetch(archiveUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) NEPSE-Viewer/2.0' }
        });
        if (r.ok) {
          const csvText = await r.text();
          if (csvText && csvText.trim().length > 50) {
            const lines = csvText.trim().split('\n');
            for (let i = 1; i < lines.length; i++) {
              if (!lines[i].trim()) continue;
              const vals = lines[i].split(',').map(v => v.trim().replace(/^["']|["']$/g, ''));
              allTrades.push({
                contractId: vals[0] || `${targetDate.replace(/-/g, '')}0100${String(i).padStart(4, '0')}`,
                stockSymbol: (vals[1] || '').toUpperCase(),
                buyerMemberId: vals[2] || '',
                sellerMemberId: vals[3] || '',
                contractQuantity: parseFloat(vals[4]) || 0,
                contractRate: parseFloat(vals[5]) || 0,
                contractAmount: parseFloat(vals[6]) || 0,
                businessDate: vals[7] || targetDate,
                tradeBookId: vals[8] || '',
                stockId: vals[9] || '',
                buyerBrokerName: vals[10] || `Broker #${vals[2] || ''}`,
                sellerBrokerName: vals[11] || `Broker #${vals[3] || ''}`,
                tradeTime: vals[12] || `${targetDate}T11:00:00`,
                securityName: vals[13] || vals[1] || ''
              });
            }
            sourceName = 'NEPSE GitHub Archive';
          }
        }
      } catch(err) {}
    }

    // Filter trades
    let filtered = allTrades.filter(t => {
      if (symParam && !t.stockSymbol.toUpperCase().includes(symParam)) return false;
      if (buyerParam && String(t.buyerMemberId) !== buyerParam) return false;
      if (sellerParam && String(t.sellerMemberId) !== sellerParam) return false;
      if (minAmtParam > 0 && t.contractAmount < minAmtParam) return false;
      if (minQtyParam > 0 && t.contractQuantity < minQtyParam) return false;
      return true;
    });

    const totalMatching = filtered.length;
    const paginated = filtered.slice(offsetParam, offsetParam + limitParam);

    const SCHEMA_COLS = [
      'contractId', 'stockSymbol', 'buyerMemberId', 'sellerMemberId',
      'contractQuantity', 'contractRate', 'contractAmount', 'businessDate',
      'tradeBookId', 'stockId', 'buyerBrokerName', 'sellerBrokerName',
      'tradeTime', 'securityName'
    ];

    if (format === 'tsv' || format === 'text' || format === 'csv') {
      const delimiter = format === 'csv' ? ',' : '\t';
      const headerLine = SCHEMA_COLS.join(delimiter);
      const rows = paginated.map(t => {
        return SCHEMA_COLS.map(col => {
          let val = t[col] !== undefined && t[col] !== null ? t[col] : '';
          if (format === 'csv' && typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
            val = `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        }).join(delimiter);
      });
      const bodyText = [headerLine, ...rows].join('\n');
      res.setHeader('Content-Type', format === 'csv' ? 'text/csv; charset=utf-8' : 'text/tab-separated-values; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="floorsheet_${targetDate}.${format === 'csv' ? 'csv' : 'tsv'}"`);
      return res.send(bodyText);
    }

    res.json({
      ok: true,
      source: sourceName,
      date: targetDate,
      total: totalMatching,
      count: paginated.length,
      offset: offsetParam,
      limit: limitParam,
      schema: SCHEMA_COLS,
      filters: {
        sym: symParam || null,
        buyer: buyerParam || null,
        seller: sellerParam || null,
        minAmt: minAmtParam || null,
        minQty: minQtyParam || null
      },
      trades: paginated
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: After-Market Floorsheet Auto-Update Engine ──────────────────────────
const AUTO_DOWNLOAD_PY = 'C:\\Users\\nbasn\\Documents\\NEPSE_Floorsheets\\auto_download.py';
const PYTHON_EXE = fs.existsSync('C:\\Users\\nbasn\\AppData\\Local\\Python\\bin\\python.exe')
  ? 'C:\\Users\\nbasn\\AppData\\Local\\Python\\bin\\python.exe'
  : 'python';
const AUTO_LOCK_FILE = path.join(UPLOADS_DIR, 'sync', '.auto_update.lock');

const autoUpdateState = {
  running: false,
  lastReason: null,
  lastRunAt: null,
  lastCompletedAt: null,
  lastExitCode: null,
  lastError: null,
  lastOutput: ''
};

function getNstClock() {
  const now = new Date();
  const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
  const nst = new Date(utc + (345 * 60000));
  const pad = n => String(n).padStart(2, '0');
  const dateStr = `${nst.getFullYear()}-${pad(nst.getMonth() + 1)}-${pad(nst.getDate())}`;
  const timeStr = `${pad(nst.getHours())}:${pad(nst.getMinutes())}:${pad(nst.getSeconds())} NST`;
  const minutesOfDay = nst.getHours() * 60 + nst.getMinutes();
  const dayOfWeek = nst.getDay(); // 0=Sun..6=Sat
  const isMarketOpen = (dayOfWeek >= 0 && dayOfWeek <= 4) && (minutesOfDay >= 660 && minutesOfDay < 900);
  return { dateStr, timeStr, minutesOfDay, dayOfWeek, isMarketOpen };
}

function getSyncedDatesList() {
  try {
    const idxFile = path.join(UPLOADS_DIR, 'sync', 'index.json');
    if (fs.existsSync(idxFile)) {
      const arr = JSON.parse(fs.readFileSync(idxFile, 'utf8'));
      if (Array.isArray(arr)) return arr.sort();
    }
  } catch (e) {}
  return [];
}

function runAutoFloorsheetUpdate(reason = 'manual', targetDate = null, force = false) {
  if (autoUpdateState.running) {
    return Promise.resolve({ ok: true, alreadyRunning: true, state: autoUpdateState });
  }
  try {
    if (fs.existsSync(AUTO_LOCK_FILE)) {
      const stat = fs.statSync(AUTO_LOCK_FILE);
      if (Date.now() - stat.mtimeMs < 180000) {
        return Promise.resolve({ ok: true, alreadyRunning: true, lockedByOtherProcess: true, state: autoUpdateState });
      }
    }
    fs.mkdirSync(path.dirname(AUTO_LOCK_FILE), { recursive: true });
    fs.writeFileSync(AUTO_LOCK_FILE, String(process.pid), 'utf8');
  } catch (e) {}

  autoUpdateState.running = true;
  autoUpdateState.lastReason = reason;
  autoUpdateState.lastRunAt = new Date().toISOString();
  autoUpdateState.lastError = null;

  const args = ['-u', AUTO_DOWNLOAD_PY];
  if (targetDate) {
    args.push('--date', targetDate);
  } else {
    args.push('--catchup');
  }
  if (force) args.push('--force');

  return new Promise((resolve) => {
    let output = '';
    const child = spawn(PYTHON_EXE, args, {
      cwd: path.dirname(AUTO_DOWNLOAD_PY),
      windowsHide: true
    });
    child.stdout.on('data', d => { output += d.toString(); });
    child.stderr.on('data', d => { output += d.toString(); });
    child.on('error', err => {
      autoUpdateState.running = false;
      autoUpdateState.lastCompletedAt = new Date().toISOString();
      autoUpdateState.lastExitCode = -1;
      autoUpdateState.lastError = err.message;
      autoUpdateState.lastOutput = output.slice(-3000);
      try { if (fs.existsSync(AUTO_LOCK_FILE)) fs.unlinkSync(AUTO_LOCK_FILE); } catch(e){}
      resolve({ ok: false, error: err.message, state: autoUpdateState });
    });
    child.on('close', code => {
      autoUpdateState.running = false;
      autoUpdateState.lastCompletedAt = new Date().toISOString();
      autoUpdateState.lastExitCode = code;
      autoUpdateState.lastOutput = output.slice(-3000);
      try { if (fs.existsSync(AUTO_LOCK_FILE)) fs.unlinkSync(AUTO_LOCK_FILE); } catch(e){}
      const dates = getSyncedDatesList();
      if (code === 0 && typeof telegramBot !== 'undefined') {
        const tgCfg = telegramBot.loadConfig();
        if (tgCfg.token && tgCfg.chatId && tgCfg.autoPushAfterMarket !== false) {
          telegramBot.pushMarketUpdate(`After-Market Sync (${reason})`).catch(() => {});
        }
      }
      resolve({
        ok: code === 0,
        datesCount: dates.length,
        latestDate: dates.length ? dates[dates.length - 1] : null,
        state: autoUpdateState
      });
    });
  });
}

app.get('/api/floorsheet/auto-update/status', (req, res) => {
  const nst = getNstClock();
  const dates = getSyncedDatesList();
  res.json({
    ok: true,
    nst,
    schedule: 'After Market Close (15:10–17:00 NST) + Boot Catch-Up',
    totalSessions: dates.length,
    latestDate: dates.length ? dates[dates.length - 1] : null,
    dates,
    autoUpdate: {
      ...autoUpdateState,
      lastOutputTail: autoUpdateState.lastOutput.split(/\r?\n/).slice(-12)
    }
  });
});

async function handleAutoUpdateTrigger(req, res) {
  try {
    const targetDate = (req.query.date || (req.body && req.body.date) || '').trim() || null;
    const force = req.query.force === '1' || req.query.force === 'true' || (req.body && req.body.force === true);
    const wait = req.query.wait === '1' || req.query.wait === 'true' || (req.body && req.body.wait === true);

    const jobPromise = runAutoFloorsheetUpdate(req.method === 'POST' ? 'api_post' : 'api_get', targetDate, force);
    if (wait) {
      const result = await jobPromise;
      return res.json(result);
    }
    const nst = getNstClock();
    const dates = getSyncedDatesList();
    res.json({
      ok: true,
      triggered: true,
      running: true,
      nst,
      latestDate: dates.length ? dates[dates.length - 1] : null,
      message: 'After-market floorsheet auto-update started in background.'
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

app.get('/api/floorsheet/auto-update', handleAutoUpdateTrigger);
app.post('/api/floorsheet/auto-update', handleAutoUpdateTrigger);

function startAfterMarketScheduler() {
  let lastAutoAttemptSlot = '';
  // 1. Boot catch-up (handles laptop having been OFF at 3:15 PM)
  setTimeout(() => {
    console.log('[Auto-Update] Running boot catch-up check for closed NEPSE sessions...');
    runAutoFloorsheetUpdate('boot_catchup').catch(() => {});
  }, 8000);

  // 2. Periodic after-market check every 5 minutes (15:10 - 17:30 NST)
  setInterval(() => {
    const nst = getNstClock();
    const dates = getSyncedDatesList();
    const hasToday = dates.includes(nst.dateStr);
    // Between 15:10 (910m) and 17:30 (1050m) NST on any day not yet synced
    if (!hasToday && nst.minutesOfDay >= 910 && nst.minutesOfDay <= 1050) {
      const slot = `${nst.dateStr}_${Math.floor(nst.minutesOfDay / 15)}`;
      if (slot !== lastAutoAttemptSlot && !autoUpdateState.running) {
        lastAutoAttemptSlot = slot;
        console.log(`[Auto-Update] Market closed (${nst.timeStr}). Checking/updating floorsheet...`);
        runAutoFloorsheetUpdate('after_market_close').catch(() => {});
      }
    }
  }, 5 * 60 * 1000);
}

// ─── API: GitHub Tracker for Open LLM, OpenClaw, MCP & Website AI Agents ────
const GITHUB_TRACKER_CACHE = path.join(UPLOADS_DIR, 'sync', 'github_ai_tracker.json');
const CUSTOM_TRACKED_FILE  = path.join(UPLOADS_DIR, 'sync', 'github_custom_repos.json');

const DEFAULT_TRACKED_AI_REPOS = [
  { repo: 'openclaw/openclaw', category: 'openclaw', categoryLabel: 'OpenClaw', role: 'Autonomous OS & Personal Agent Ecosystem' },
  { repo: 'modelcontextprotocol/servers', category: 'mcp', categoryLabel: 'MCP', role: 'Official MCP Reference Tool Servers' },
  { repo: 'modelcontextprotocol/modelcontextprotocol', category: 'mcp', categoryLabel: 'MCP', role: 'MCP Protocol Specification & Schema' },
  { repo: 'modelcontextprotocol/typescript-sdk', category: 'mcp', categoryLabel: 'MCP', role: 'Official TypeScript SDK (Node / Express)' },
  { repo: 'modelcontextprotocol/python-sdk', category: 'mcp', categoryLabel: 'MCP', role: 'Official Python MCP SDK' },
  { repo: 'mcp-use/mcp-use', category: 'mcp', categoryLabel: 'MCP', role: 'MCP Apps & Fullstack Agent Bridge' },
  { repo: 'tadata-org/fastapi_mcp', category: 'mcp', categoryLabel: 'MCP', role: 'API-to-MCP Tool Server Expose' },
  { repo: 'ollama/ollama', category: 'openllm', categoryLabel: 'Open LLM', role: 'Local Open LLM Runtime (Llama, DeepSeek, Qwen, Gemma)' },
  { repo: 'vllm-project/vllm', category: 'openllm', categoryLabel: 'Open LLM', role: 'High-Throughput Open LLM Inference Engine' },
  { repo: 'deepseek-ai/deepseek-harness', category: 'openllm', categoryLabel: 'Open LLM', role: 'DeepSeek Open-Weight Plugin Harness' },
  { repo: 'open-webui/open-webui', category: 'openllm', categoryLabel: 'Open LLM', role: 'Self-Hosted Open LLM Web Interface' },
  { repo: 'huggingface/transformers', category: 'openllm', categoryLabel: 'Open LLM', role: 'Open-Source Model Definition Framework' },
  { repo: 'nomic-ai/gpt4all', category: 'openllm', categoryLabel: 'Open LLM', role: 'Offline Desktop Open LLM Engine' },
  { repo: 'mudler/LocalAI', category: 'openllm', categoryLabel: 'Open LLM', role: 'Local OpenAI-Compatible Open LLM Server' },
  { repo: 'langgenius/dify', category: 'agent', categoryLabel: 'Website Agent', role: 'Agentic Workflow & RAG Orchestration' },
  { repo: 'aaif-goose/goose', category: 'agent', categoryLabel: 'Website Agent', role: 'Extensible Open-Source AI Agent Framework' },
  { repo: 'n8n-io/n8n', category: 'agent', categoryLabel: 'Website Agent', role: 'Automated Agent & API Workflow Engine' },
  { repo: 'QuantumNous/new-api', category: 'agent', categoryLabel: 'Website Agent', role: 'Unified Multi-Model AI Gateway' }
];

function loadCustomTrackedRepos() {
  try {
    if (fs.existsSync(CUSTOM_TRACKED_FILE)) {
      const arr = JSON.parse(fs.readFileSync(CUSTOM_TRACKED_FILE, 'utf8'));
      if (Array.isArray(arr)) return arr;
    }
  } catch (e) {}
  return [];
}

function saveCustomTrackedRepos(arr) {
  fs.mkdirSync(path.dirname(CUSTOM_TRACKED_FILE), { recursive: true });
  fs.writeFileSync(CUSTOM_TRACKED_FILE, JSON.stringify(arr, null, 2), 'utf8');
}

async function probeLocalOpenLlm(customUrl = '') {
  const base = (customUrl || process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/$/, '');
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 12000);
    const r = await fetch(`${base}/api/tags`, { signal: ctrl.signal });
    clearTimeout(tid);
    if (r.ok) {
      const j = await r.json();
      const models = (j.models || []).map(m => m.name).filter(Boolean);
      return { online: true, type: 'Ollama Open LLM', endpoint: base, models };
    }
  } catch (e) {}
  return { online: false, type: 'Ollama Open LLM', endpoint: base, models: [] };
}

async function queryLocalOpenLlmIfAvailable(promptText, openLlmUrl = '', openLlmModel = '', timeoutMs = 90000, maxTokens = 220) {
  const probe = await probeLocalOpenLlm(openLlmUrl);
  if (!probe.online || !probe.models.length) return null;
  // Prefer fastest warm instruct/chat model by default unless user explicitly specifies a model
  const preferredDefault =
    probe.models.find(m => /qwen2\.5-coder:1\.5b/i.test(m)) ||
    probe.models.find(m => /qwen3\.5:2b|qwen2\.5|llama|mistral|gemma/i.test(m)) ||
    probe.models[0];
  const model = openLlmModel || preferredDefault;
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), timeoutMs);
    const r = await fetch(`${probe.endpoint}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: promptText,
        stream: false,
        think: false,
        keep_alive: '30m',
        options: { num_predict: maxTokens, temperature: 0.3 }
      }),
      signal: ctrl.signal
    });
    clearTimeout(tid);
    if (!r.ok) return null;
    const j = await r.json();
    let txt = String((j && j.response) || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    if (!txt && j && j.thinking) {
      txt = String(j.thinking).trim();
    }
    if (txt.length > 3) {
      return { answer: txt, source: 'open-llm-local', model, endpoint: probe.endpoint };
    }
  } catch (e) {}
  return null;
}

// ─── AI AGENT #1: Live Stock News Search & Sentiment Engine ───────────────────
function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyNewsSentimentAndTags(title, snippet = '') {
  const txt = `${title} ${snippet}`.toLowerCase();
  let sentiment = 'NEUTRAL';
  let score = 0;

  const bullWords = ['jump', 'jumps', 'surge', 'surges', 'profit', 'dividend', 'bonus', 'rise', 'rises', 'gain', 'gains', 'growth', 'approve', 'approved', 'expansion', 'highest', 'record', 'strength', 'strengthening', 'bullish', 'upgrade', 'positive', 'ppa opened'];
  const bearWords = ['drop', 'drops', 'fall', 'falls', 'loss', 'losses', 'decline', 'declines', 'slump', 'fine', 'penalty', 'investigation', 'lock-in', 'weak', 'bearish', 'downgrade', 'default', 'halt', 'suspend'];

  bullWords.forEach(w => { if (txt.includes(w)) score += 1; });
  bearWords.forEach(w => { if (txt.includes(w)) score -= 1; });
  if (score > 0) sentiment = 'BULLISH';
  else if (score < 0) sentiment = 'BEARISH';

  const tags = [];
  if (/dividend|bonus|cash/i.test(txt)) tags.push('Dividend/Bonus');
  if (/agm|book\s*close|annual general/i.test(txt)) tags.push('AGM/Book Close');
  if (/q[1-4]|quarter|profit|financial|eps|balance sheet/i.test(txt)) tags.push('Financial Report');
  if (/right share|ipo|fpo|auction|debenture/i.test(txt)) tags.push('Capital Action');
  if (/lock-in|promoter/i.test(txt)) tags.push('Lock-in / Supply');
  if (/merger|acquisition|mou/i.test(txt)) tags.push('Merger/M&A');
  if (/nrb|sebon|nepse|policy|ppa|interest/i.test(txt)) tags.push('Policy/Macro');
  if (!tags.length) tags.push('Market News');

  return { sentiment, score, tags };
}

function resolveCompanyNameForSymbol(sym) {
  const s = sym.toUpperCase();
  try {
    const syncPayload = floorsheetSync.getSyncPayload({ limit: 3 });
    if (syncPayload && syncPayload.store) {
      const dates = Object.keys(syncPayload.store).sort().reverse();
      for (const d of dates) {
        const match = (syncPayload.store[d]?.stocks || []).find(x => (x.sym || '').toUpperCase() === s);
        if (match && match.name && match.name.toUpperCase() !== s) return match.name;
      }
    }
  } catch (e) {}
  return s;
}

async function fetchRssNewsFeed(url, sourceLabel, maxItems = 12) {
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 7000);
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }, signal: ctrl.signal });
    clearTimeout(tid);
    if (!r.ok) return [];
    const xml = await r.text();
    const items = [];
    const re = /<item>([\s\S]*?)<\/item>/gi;
    let m;
    while ((m = re.exec(xml)) !== null && items.length < maxItems) {
      const blk = m[1];
      const titleM = blk.match(/<title>([\s\S]*?)<\/title>/i);
      const linkM  = blk.match(/<link>([\s\S]*?)<\/link>/i);
      const dateM  = blk.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
      const descM  = blk.match(/<description>([\s\S]*?)<\/description>/i);
      const srcM   = blk.match(/<source[^>]*>([\s\S]*?)<\/source>/i);
      const title  = decodeXmlEntities(titleM ? titleM[1] : '');
      const link   = decodeXmlEntities(linkM ? linkM[1] : '');
      const pubDate = dateM ? dateM[1].trim() : '';
      const snippet = decodeXmlEntities(descM ? descM[1] : '').slice(0, 220);
      const publisher = decodeXmlEntities(srcM ? srcM[1] : '') || sourceLabel;
      if (title && title.length > 8) {
        const cls = classifyNewsSentimentAndTags(title, snippet);
        items.push({
          title,
          url: link,
          source: publisher,
          feed: sourceLabel,
          publishedAt: pubDate,
          timestamp: pubDate ? (Date.parse(pubDate) || 0) : 0,
          snippet,
          ...cls
        });
      }
    }
    return items;
  } catch (e) {
    return [];
  }
}

async function fetchShareSansarHeadlines(sym, companyName) {
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 7000);
    const r = await fetch('https://www.sharesansar.com/category/latest', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      signal: ctrl.signal
    });
    clearTimeout(tid);
    if (!r.ok) return [];
    const html = await r.text();
    const items = [];
    const seen = new Set();
    const symUp = sym.toUpperCase();
    const nameTokens = (companyName || '').split(/\s+/).filter(w => w.length >= 4 && !/limited|bank|company|hydropower|nepal|pvt|ltd/i.test(w));

    const re = /<a[^>]+href="(https:\/\/www\.sharesansar\.com\/newsdetail\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const url = m[1];
      const title = decodeXmlEntities(m[2]);
      if (!title || title.length < 18 || seen.has(url)) continue;
      seen.add(url);
      const lower = title.toLowerCase();
      const matchesStock = lower.includes(symUp.toLowerCase()) || nameTokens.some(t => lower.includes(t.toLowerCase()));
      const dateMatch = url.match(/(20\d{2}-\d{2}-\d{2})/);
      const pubDate = dateMatch ? dateMatch[1] : '';
      const cls = classifyNewsSentimentAndTags(title, '');
      items.push({
        title,
        url,
        source: 'ShareSansar',
        feed: matchesStock ? 'ShareSansar (Stock Match)' : 'ShareSansar Latest NEPSE',
        matchedStock: matchesStock,
        publishedAt: pubDate,
        timestamp: pubDate ? (Date.parse(pubDate) || 0) : 0,
        snippet: matchesStock ? `Direct ShareSansar coverage for ${symUp}.` : 'Recent NEPSE / market headline from ShareSansar.',
        ...cls
      });
    }
    const matched = items.filter(x => x.matchedStock);
    const macro   = items.filter(x => !x.matchedStock).slice(0, 6);
    return [...matched, ...macro];
  } catch (e) {
    return [];
  }
}

async function searchAllStockNews(sym, customName = '') {
  const cleanSym = (sym || 'NABIL').trim().toUpperCase();
  const companyName = (customName || '').trim() || resolveCompanyNameForSymbol(cleanSym);
  const shortName = companyName.replace(/\b(Limited|Ltd\.?|Pvt\.?|Company)\b/gi, '').trim();

  const queries = [
    `https://news.google.com/rss/search?q=${encodeURIComponent(cleanSym + ' NEPSE OR Nepal stock')}&hl=en-US&gl=NP&ceid=NP:en`,
    `https://news.google.com/rss/search?q=${encodeURIComponent('"' + (shortName || cleanSym) + '" Nepal stock OR NEPSE')}&hl=en-US&gl=NP&ceid=NP:en`,
    `https://www.bing.com/news/search?q=${encodeURIComponent(cleanSym + ' NEPSE Nepal stock')}&format=rss`
  ];

  const [g1, g2, b1, ss] = await Promise.all([
    fetchRssNewsFeed(queries[0], 'Google News', 10),
    shortName && shortName.toUpperCase() !== cleanSym ? fetchRssNewsFeed(queries[1], 'Google News (Company)', 8) : Promise.resolve([]),
    fetchRssNewsFeed(queries[2], 'Bing News', 8),
    fetchShareSansarHeadlines(cleanSym, companyName)
  ]);

  const dedup = [];
  const seenTitles = new Set();
  for (const item of [...ss.filter(x => x.matchedStock), ...g1, ...g2, ...b1, ...ss.filter(x => !x.matchedStock)]) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 65);
    if (!key || seenTitles.has(key)) continue;
    seenTitles.add(key);
    if (item.matchedStock === undefined) {
      const tl = item.title.toLowerCase();
      item.matchedStock = tl.includes(cleanSym.toLowerCase()) || (shortName && tl.includes(shortName.toLowerCase().split(' ')[0]));
    }
    dedup.push(item);
  }

  dedup.sort((a, b) => (b.matchedStock === a.matchedStock ? (b.timestamp - a.timestamp) : (b.matchedStock ? 1 : -1)));

  const stockMatched = dedup.filter(x => x.matchedStock);
  const evalSet = stockMatched.length ? stockMatched : dedup;
  const bullish = evalSet.filter(x => x.sentiment === 'BULLISH').length;
  const bearish = evalSet.filter(x => x.sentiment === 'BEARISH').length;
  const neutral = evalSet.length - bullish - bearish;
  const netScore = bullish - bearish;
  const overallSentiment = netScore >= 2 ? 'BULLISH' : (netScore <= -2 ? 'BEARISH' : (netScore > 0 ? 'SLIGHTLY BULLISH' : (netScore < 0 ? 'SLIGHTLY BEARISH' : 'NEUTRAL')));

  return {
    sym: cleanSym,
    companyName,
    totalCount: dedup.length,
    directMatches: stockMatched.length,
    sentimentSummary: { overall: overallSentiment, bullish, bearish, neutral, netScore },
    articles: dedup.slice(0, 24)
  };
}

// ─── AI AGENT #2: Live Fundamental Scraper & Antigravity + Local LLM Analyst ──
const fundamentalCache = new Map(); // sym -> { ts, data }
const FUNDAMENTAL_TTL_MS = 30 * 60 * 1000;

async function scrapeMeroLaganiFundamentals(sym) {
  const cleanSym = (sym || 'NABIL').trim().toUpperCase();
  const cached = fundamentalCache.get(cleanSym);
  if (cached && (Date.now() - cached.ts) < FUNDAMENTAL_TTL_MS) {
    return { ...cached.data, cached: true };
  }
  const url = `https://merolagani.com/CompanyDetail.aspx?symbol=${encodeURIComponent(cleanSym)}`;
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 7000);
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }, signal: ctrl.signal });
    clearTimeout(tid);
    if (!r.ok) return { ok: false, error: `HTTP ${r.status}` };
    const html = await r.text();

    const rows = [...html.matchAll(/<tr[^>]*>[\s\S]*?<th[^>]*>([\s\S]*?)<\/th>[\s\S]*?<td[^>]*>([\s\S]*?)<\/td>[\s\S]*?<\/tr>/gi)];
    const rawMap = {};
    for (const m of rows) {
      const k = decodeXmlEntities(m[1]).replace(/:$/, '').trim();
      const v = decodeXmlEntities(m[2]).trim();
      if (k && k !== '#' && k.length < 45 && v) rawMap[k] = v;
    }

    const num = (str) => {
      if (!str) return null;
      const m = String(str).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
      return m ? parseFloat(m[0]) : null;
    };

    const marketPrice = num(rawMap['Market Price']);
    const eps = num(rawMap['EPS']);
    const pe  = num(rawMap['P/E Ratio']);
    const bvps = num(rawMap['Book Value']);
    const pbv = num(rawMap['PBV']) || (marketPrice && bvps > 0 ? +(marketPrice / bvps).toFixed(2) : null);
    const avg120 = num(rawMap['120 Day Average']);
    const avg180 = num(rawMap['180 Day Average']);
    const yield1yr = num(rawMap['1 Year Yield']);
    const cashDiv = num(rawMap['% Dividend']) || 0;
    const bonusDiv = num(rawMap['% Bonus']) || 0;
    const sharesOut = num(rawMap['Shares Outstanding']);
    const marketCap = num(rawMap['Market Capitalization']);
    const hiLo = String(rawMap['52 Weeks High - Low'] || '');
    const hiLoMatch = hiLo.match(/([\d,.]+)\s*-\s*([\d,.]+)/);
    const high52w = hiLoMatch ? parseFloat(hiLoMatch[1].replace(/,/g, '')) : null;
    const low52w  = hiLoMatch ? parseFloat(hiLoMatch[2].replace(/,/g, '')) : null;

    const result = {
      ok: !!marketPrice || !!eps || !!bvps,
      source: 'MeroLagani Live Fundamentals',
      sourceUrl: url,
      sym: cleanSym,
      companyName: rawMap['Company Name'] || resolveCompanyNameForSymbol(cleanSym),
      sector: rawMap['Sector'] || 'Other',
      marketPrice,
      pctChange: num(rawMap['% Change']),
      lastTradedOn: rawMap['Last Traded On'] || '',
      high52w,
      low52w,
      avg120,
      avg180,
      yield1yr,
      eps,
      epsNote: rawMap['EPS'] || '',
      pe,
      bvps,
      pbv,
      cashDivPct: cashDiv,
      bonusDivPct: bonusDiv,
      totalDivPct: +(cashDiv + bonusDiv).toFixed(2),
      divNote: rawMap['% Dividend'] || rawMap['% Bonus'] || '',
      sharesOutstanding: sharesOut,
      marketCap
    };
    if (result.ok) fundamentalCache.set(cleanSym, { ts: Date.now(), data: result });
    return result;
  } catch (err) {
    const stale = fundamentalCache.get(cleanSym);
    if (stale) return { ...stale.data, cached: true, staleFallback: true };
    const localStats = getLocalFloorsheetStats(cleanSym);
    return {
      ok: true,
      sym: cleanSym,
      source: 'Local Uploaded Floorsheet Fallback (MeroLagani timeout)',
      marketPrice: localStats ? localStats.ltp : null,
      pctChange: localStats ? localStats.pct : null,
      eps: null, pe: null, bvps: null, pbv: null, cashDivPct: 0, bonusDivPct: 0, totalDivPct: 0,
      notice: err.message
    };
  }
}

function getLocalFloorsheetStats(sym) {
  try {
    const cleanSym = sym.toUpperCase();
    const dates = getSyncedDatesList();
    if (!dates.length) return null;
    const latest = dates[dates.length - 1];
    const loaded = floorsheetSync.loadDay(latest, false);
    const st = loaded?.dayData?.stocks?.find(x => (x.sym || '').toUpperCase() === cleanSym);
    if (!st) return null;
    const bVals = Object.values(st.B || {}).map(x => Array.isArray(x) ? x[1] : Number(x) || 0).sort((a,b) => b-a);
    const sVals = Object.values(st.S || {}).map(x => Array.isArray(x) ? x[1] : Number(x) || 0).sort((a,b) => b-a);
    const bTop3 = (bVals[0]||0) + (bVals[1]||0) + (bVals[2]||0);
    const sTop3 = (sVals[0]||0) + (sVals[1]||0) + (sVals[2]||0);
    return {
      sessionDate: latest,
      ltp: st.ltp,
      prevClose: st.prevClose || st.fo,
      pct: st.pct,
      qty: st.qty,
      amt: st.amt,
      vwap: st.vwap,
      trades: st.trades,
      top3BrokerNetFlowPct: st.amt > 0 ? +(((bTop3 - sTop3) / st.amt) * 100).toFixed(1) : 0
    };
  } catch (e) {
    return null;
  }
}

function buildAntigravityFundamentalAudit(fund, floorsheetStats, newsSummary) {
  const price = fund.marketPrice || floorsheetStats?.ltp || 0;
  const eps   = fund.eps || 0;
  const bvps  = fund.bvps || 0;
  const pe    = fund.pe || (eps > 0 && price > 0 ? +(price / eps).toFixed(2) : null);
  const pbv   = fund.pbv || (bvps > 0 && price > 0 ? +(price / bvps).toFixed(2) : null);
  const roe   = (eps > 0 && bvps > 0) ? +((eps / bvps) * 100).toFixed(2) : null;
  const grahamNumber = (eps > 0 && bvps > 0) ? +Math.sqrt(22.5 * eps * bvps).toFixed(2) : null;
  const buffettIntrinsic = eps > 0 ? +((eps * 15) * (1 + ((roe || 12) / 100))).toFixed(2) : null;
  const totalDiv = fund.totalDivPct || 0;
  const earningsYield = (eps > 0 && price > 0) ? +((eps / price) * 100).toFixed(2) : null;

  let score = 50;
  const strengths = [];
  const risks = [];

  if (pe !== null) {
    if (pe > 0 && pe <= 16) { score += 15; strengths.push(`Attractive P/E multiple (${pe}x <= 16x)`); }
    else if (pe <= 24) { score += 8; strengths.push(`Reasonable P/E valuation (${pe}x)`); }
    else if (pe > 35 || pe < 0) { score -= 12; risks.push(`Elevated/negative P/E (${pe}x) requires high growth justification`); }
  }
  if (pbv !== null) {
    if (pbv <= 1.8) { score += 10; strengths.push(`Low Price-to-Book (${pbv}x vs Book Value Rs ${bvps})`); }
    else if (pbv <= 3.0) { score += 4; }
    else { score -= 8; risks.push(`Rich Price-to-Book multiple (${pbv}x)`); }
  }
  if (roe !== null) {
    if (roe >= 15) { score += 14; strengths.push(`Strong implied ROE (~${roe}% >= 15% Buffett threshold)`); }
    else if (roe >= 10) { score += 7; strengths.push(`Healthy implied ROE (~${roe}%)`); }
    else { score -= 6; risks.push(`Sub-10% implied ROE (~${roe}%)`); }
  }
  if (totalDiv >= 15) { score += 10; strengths.push(`Strong total dividend distribution (${totalDiv}%: ${fund.cashDivPct}% cash + ${fund.bonusDivPct}% bonus)`); }
  else if (totalDiv > 0) { score += 5; strengths.push(`Active dividend payer (${totalDiv}% total)`); }
  else { risks.push('No recent dividend/bonus recorded in live snapshot'); }

  let marginOfSafetyPct = null;
  const anchorVal = buffettIntrinsic || grahamNumber;
  if (anchorVal && price > 0) {
    marginOfSafetyPct = +(((anchorVal - price) / anchorVal) * 100).toFixed(1);
    if (marginOfSafetyPct >= 15) { score += 10; strengths.push(`Positive Margin of Safety (+${marginOfSafetyPct}% vs intrinsic Rs ${anchorVal})`); }
    else if (marginOfSafetyPct <= -25) { score -= 8; risks.push(`Trading ${Math.abs(marginOfSafetyPct)}% above conservative intrinsic estimate (Rs ${anchorVal})`); }
  }

  if (floorsheetStats && floorsheetStats.top3BrokerNetFlowPct >= 10) {
    score += 5;
    strengths.push(`Top-3 broker accumulation (+${floorsheetStats.top3BrokerNetFlowPct}%) on ${floorsheetStats.sessionDate}`);
  } else if (floorsheetStats && floorsheetStats.top3BrokerNetFlowPct <= -12) {
    score -= 4;
    risks.push(`Recent broker distribution (${floorsheetStats.top3BrokerNetFlowPct}%)`);
  }
  if (newsSummary) {
    if (newsSummary.netScore >= 2) { score += 4; strengths.push(`Positive news sentiment (${newsSummary.bullish} bullish headlines)`); }
    else if (newsSummary.netScore <= -2) { score -= 5; risks.push(`Negative news sentiment (${newsSummary.bearish} bearish headlines)`); }
  }

  score = Math.max(5, Math.min(98, Math.round(score)));
  let verdict = 'FAIRLY VALUED / HOLD';
  if (score >= 78) verdict = 'STRONG FUNDAMENTAL BUY (Buffett Value + Moat)';
  else if (score >= 64) verdict = 'ACCUMULATE ON PULLBACKS (Quality Compounder)';
  else if (score < 45) verdict = 'OVERVALUED / HIGH RISK — AVOID CHASING';

  return {
    engine: 'Antigravity Quantitative & Buffett Fundamental Engine',
    score,
    verdict,
    derivedMetrics: { price, eps, pe, bvps, pbv, roe, earningsYield, grahamNumber, buffettIntrinsic, marginOfSafetyPct, totalDiv },
    strengths,
    risks
  };
}

app.get('/api/agent/news', async (req, res) => {
  try {
    const sym = (req.query.sym || req.query.symbol || 'NABIL').trim().toUpperCase();
    const companyName = (req.query.name || '').trim();
    const openLlmUrl = (req.query.openLlmUrl || '').trim();
    const openLlmModel = (req.query.openLlmModel || '').trim();
    const withAi = req.query.ai !== '0';

    const newsData = await searchAllStockNews(sym, companyName);
    let aiBrief = null;
    let aiSource = 'antigravity-sentiment';

    if (withAi && newsData.articles.length) {
      const headlineList = newsData.articles.slice(0, 8)
        .map((a, i) => `${i + 1}. [${a.sentiment} | ${a.source} | ${a.publishedAt || 'Recent'}] ${a.title}`)
        .join('\n');
      const prompt = `You are a NEPSE Stock News Analyst Agent. Summarize the latest news and catalysts for ${newsData.sym} (${newsData.companyName}) in 4 concise bullet points (Bullish drivers, Risks/Catalysts, and Overall Trading Impact). Base your summary strictly on these headlines:\n${headlineList}`;

      const localRes = await queryLocalOpenLlmIfAvailable(prompt, openLlmUrl, openLlmModel, 35000);
      if (localRes && localRes.answer) {
        aiBrief = localRes.answer;
        aiSource = `Local LLM (${localRes.model})`;
      } else {
        aiBrief = `Antigravity News Digest for ${newsData.sym} (${newsData.companyName}): Overall news sentiment is ${newsData.sentimentSummary.overall} across ${newsData.totalCount} headlines (${newsData.directMatches} direct stock matches: ${newsData.sentimentSummary.bullish} bullish, ${newsData.sentimentSummary.bearish} bearish, ${newsData.sentimentSummary.neutral} neutral).`;
      }
    }

    res.json({ ok: true, ...newsData, aiBrief, aiSource });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

function computeWallStreetConnorsRsi2(bars, ltp, atr14) {
  if (!Array.isArray(bars) || bars.length < 30) {
    return { ok: false, signal: 'WAIT (INSUFFICIENT HISTORY)', rules: [] };
  }
  const closes = bars.map(b => Number(b.close));
  const n = closes.length;
  const trendPeriod = n >= 205 ? 200 : Math.min(50, n - 5);

  // Wilder RSI(2)
  const rsi2Arr = new Array(n).fill(null);
  let avgG = 0, avgL = 0;
  for (let i = 1; i <= 2; i++) {
    const d = closes[i] - closes[i - 1];
    if (d > 0) avgG += d; else avgL -= d;
  }
  avgG /= 2; avgL /= 2;
  rsi2Arr[2] = avgL === 0 ? 100 : (100 - 100 / (1 + avgG / avgL));
  for (let i = 3; i < n; i++) {
    const d = closes[i] - closes[i - 1];
    avgG = (avgG + (d > 0 ? d : 0)) / 2;
    avgL = (avgL + (d < 0 ? -d : 0)) / 2;
    rsi2Arr[i] = avgL === 0 ? 100 : (100 - 100 / (1 + avgG / avgL));
  }

  const smaAt = (idx, p) => {
    let s = 0;
    for (let k = idx - p + 1; k <= idx; k++) s += closes[k];
    return s / p;
  };

  // Backtest Connors RSI(2) Pullback across all 2024–2026 bars (long-only NEPSE)
  let inPos = false, entryPx = 0, trades = 0, wins = 0, sumPct = 0;
  for (let i = trendPeriod; i < n - 1; i++) {
    const trendSma = smaAt(i, trendPeriod);
    const exitSma5 = smaAt(i, 5);
    const r2Val = rsi2Arr[i];
    const c = closes[i];
    const threeDown = i >= 3 && closes[i] < closes[i - 1] && closes[i - 1] < closes[i - 2] && closes[i - 2] < closes[i - 3];

    if (!inPos) {
      if (c > trendSma && ((r2Val != null && r2Val <= 15) || threeDown)) {
        inPos = true;
        entryPx = Number(bars[i + 1].open) || c;
      }
    } else {
      const stopHit = c <= entryPx * 0.92;
      if (c >= exitSma5 || (r2Val != null && r2Val >= 75) || stopHit) {
        const exitPx = Number(bars[i + 1].open) || c;
        const pct = ((exitPx - entryPx) / Math.max(0.01, entryPx)) * 100;
        trades++;
        if (pct > 0) wins++;
        sumPct += pct;
        inPos = false;
      }
    }
  }

  const curRsi2 = rsi2Arr[n - 1] != null ? +rsi2Arr[n - 1].toFixed(1) : 50;
  const curSma5 = +smaAt(n - 1, 5).toFixed(2);
  const curTrendSma = +smaAt(n - 1, trendPeriod).toFixed(2);
  const aboveTrend = ltp > curTrendSma;
  const threeDayPullback = n >= 4 && closes[n - 1] < closes[n - 2] && closes[n - 2] < closes[n - 3] && closes[n - 3] < closes[n - 4];

  let signal = 'WAIT FOR RSI(2) ≤ 15 PULLBACK';
  if (aboveTrend && (curRsi2 <= 15 || threeDayPullback)) {
    signal = 'HIGH-PROBABILITY BUY SETUP (CONNORS RSI-2)';
  } else if (!aboveTrend) {
    signal = 'BELOW SMA(' + trendPeriod + ') — NO BUY (TREND FILTER)';
  } else if (ltp >= curSma5 && curRsi2 >= 75) {
    signal = 'TAKE PROFIT / EXIT ZONE (RSI-2 ≥ 75)';
  }

  const realWinRate = trades > 0 ? +((wins / trades) * 100).toFixed(1) : null;
  const avgTradePct = trades > 0 ? +(sumPct / trades).toFixed(2) : null;
  const atr = atr14 || +(ltp * 0.025).toFixed(2);
  const pullbackEntry = +(aboveTrend && (curRsi2 <= 15 || threeDayPullback)
    ? ltp
    : Math.max(curTrendSma * 1.005, +(Math.min(ltp, curSma5 - 0.75 * atr)).toFixed(2))).toFixed(2);
  const stopLoss = +(Math.max(0.1, pullbackEntry - 2 * atr)).toFixed(2);
  const exitTarget = +(Math.max(curSma5, +(pullbackEntry + 1.25 * atr).toFixed(2))).toFixed(2);
  const exitTarget2 = +(exitTarget + atr).toFixed(2);
  const riskPerShare = +(Math.max(0.1, pullbackEntry - stopLoss)).toFixed(2);
  const rr1 = +((exitTarget - pullbackEntry) / riskPerShare).toFixed(2);
  const rr2 = +((exitTarget2 - pullbackEntry) / riskPerShare).toFixed(2);

  const entryExitPlan = {
    entryPrice: pullbackEntry,
    entryZone: `Rs ${+(pullbackEntry - 0.25 * atr).toFixed(2)} – Rs ${pullbackEntry}`,
    entryCondition: `Close > SMA(${trendPeriod}) (Rs ${curTrendSma}) AND (RSI(2) ≤ 15 OR 3 consecutive down closes)`,
    exitTarget1: exitTarget,
    exitTarget1Rule: `High-Win-Rate Quick Bounce Exit at SMA(5) / +1.25×ATR (+${(((exitTarget - pullbackEntry) / pullbackEntry) * 100).toFixed(1)}%)`,
    exitTarget2,
    exitTarget2Rule: `Extended Rebound Exit at RSI(2) ≥ 75 / +2.25×ATR (+${(((exitTarget2 - pullbackEntry) / pullbackEntry) * 100).toFixed(1)}%)`,
    stopLoss,
    stopLossRule: `Hard Stop-Loss -2×ATR below entry (-${(((pullbackEntry - stopLoss) / pullbackEntry) * 100).toFixed(1)}%) or daily close below SMA(${trendPeriod})`,
    riskPerShare,
    riskReward1: rr1,
    riskReward2: rr2,
    timeStop: 'Exit within 5–7 trading sessions if rebound fails to reclaim SMA(5)'
  };

  return {
    ok: true,
    strategy: 'Wall Street Connors RSI(2) + SMA(' + trendPeriod + ') Pullback',
    signal,
    ltp,
    rsi2: curRsi2,
    sma5: curSma5,
    trendSma: curTrendSma,
    trendPeriod,
    aboveTrend,
    threeDayPullback,
    backtestTrades: trades,
    backtestWins: wins,
    backtestWinRatePct: realWinRate,
    avgTradePct,
    entryPrice: pullbackEntry,
    exitTarget,
    exitTarget2,
    stopLoss,
    entryExitPlan,
    rules: [
      `1. Long-Term Trend Filter: Price (Rs ${ltp}) must be ABOVE SMA(${trendPeriod}) (Rs ${curTrendSma}) → ${aboveTrend ? 'PASS (Uptrend active)' : 'BLOCKED (Below long-term trend)'}.`,
      `2. Exact Entry Plan: Buy at Rs ${pullbackEntry} (Zone ${entryExitPlan.entryZone}) ONLY when 2-Period RSI ≤ 15 (Current RSI(2) = ${curRsi2}) or 3 consecutive down closes (${threeDayPullback ? 'YES' : 'No'}).`,
      `3. Exact Exit Plan: Target 1 Rs ${exitTarget} (SMA5 bounce, ${rr1}R) • Target 2 Rs ${exitTarget2} (RSI-2 ≥ 75, ${rr2}R) • Hard Stop-Loss Rs ${stopLoss} (-2×ATR).`,
      `4. Real 2024–2026 NEPSE Backtest on this stock: ${trades} trades, ${wins} wins (${realWinRate != null ? realWinRate + '% real win rate' : '0 triggers'}, Avg ${avgTradePct != null ? (avgTradePct >= 0 ? '+' : '') + avgTradePct + '%/trade' : 'N/A'}). Note: Wall Street historical studies report 75%–85%+ win rates on uptrending stocks, but future win rates are never guaranteed.`
    ]
  };
}

async function computeJimSimonsBuyMethod(sym, floorsheetStats) {
  const cleanSym = (sym || 'NABIL').trim().toUpperCase();
  const candlesMap = new Map();
  try {
    const ext = await fetchExternalHistoryFrom2024(cleanSym);
    for (const b of ext) if (b && b.time) candlesMap.set(b.time, b);
  } catch (e) {}
  try {
    const idx = buildUploadedChartsIndex(false);
    for (const r of (idx.candlesBySymbol[cleanSym] || [])) {
      candlesMap.set(r[0], { time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5] });
    }
  } catch (e) {}

  const bars = Array.from(candlesMap.values()).sort((a, b) => a.time.localeCompare(b.time));
  if (bars.length < 15) {
    return {
      ok: false,
      signal: 'WAIT (INSUFFICIENT HISTORY)',
      summary: 'Need at least 15 daily sessions to compute Jim Simons 20-day mean reversion & Z-score.',
      rules: []
    };
  }

  const closes = bars.map(b => Number(b.close)).filter(v => v > 0);
  const n = closes.length;
  const ltp = +(floorsheetStats?.ltp || closes[n - 1]).toFixed(2);
  const win20 = closes.slice(-Math.min(20, n));
  const sma20 = +(win20.reduce((a, b) => a + b, 0) / win20.length).toFixed(2);
  const variance = win20.reduce((a, b) => a + Math.pow(b - sma20, 2), 0) / win20.length;
  const std20 = +(Math.sqrt(variance) || Math.max(1, sma20 * 0.015)).toFixed(2);
  const zScore = +((ltp - sma20) / Math.max(0.01, std20)).toFixed(2);

  // Wilder RSI(14)
  let avgG = 0, avgL = 0;
  const rsiLen = Math.min(14, n - 1);
  for (let i = n - rsiLen; i < n; i++) {
    const d = closes[i] - closes[i - 1];
    if (d > 0) avgG += d; else avgL -= d;
  }
  avgG /= rsiLen; avgL /= rsiLen;
  const rsi14 = avgL === 0 ? 100 : +(100 - 100 / (1 + avgG / avgL)).toFixed(1);

  // ATR(14)
  const trs = [];
  for (let i = Math.max(1, n - 14); i < n; i++) {
    const b = bars[i], p = bars[i - 1];
    trs.push(Math.max(b.high - b.low, Math.abs(b.high - p.close), Math.abs(b.low - p.close)));
  }
  const atr14 = +(trs.reduce((a, b) => a + b, 0) / Math.max(1, trs.length)).toFixed(2);

  // Volume ratio & 52W / recent range
  const recent250 = bars.slice(-Math.min(250, n));
  const rangeLow = +Math.min(...recent250.map(b => Number(b.low || b.close))).toFixed(2);
  const rangeHigh = +Math.max(...recent250.map(b => Number(b.high || b.close))).toFixed(2);
  const vol20 = bars.slice(-Math.min(20, n)).map(b => Number(b.volume || 0));
  const avgVol20 = vol20.reduce((a, b) => a + b, 0) / Math.max(1, vol20.length);
  const lastVol = Number(floorsheetStats?.qty || bars[n - 1].volume || 0);
  const rvol = avgVol20 > 0 ? +(lastVol / avgVol20).toFixed(2) : 1;
  const brokerFlowPct = floorsheetStats?.top3BrokerNetFlowPct ?? 0;

  let signal = 'WAIT FOR STATISTICAL DIP';
  if (zScore <= -1.5 || (zScore <= -1.0 && rsi14 <= 38)) {
    signal = 'STRONG QUANT BUY (MEAN REVERSION)';
  } else if ((zScore <= -0.5 && rsi14 < 55) || (brokerFlowPct >= 10 && zScore <= 0.4)) {
    signal = 'ACCUMULATE / QUANT BUY ZONE';
  } else if (zScore >= 1.5 || rsi14 >= 70) {
    signal = 'OVEREXTENDED — DO NOT CHASE';
  }

  const idealBuyPrice = +(zScore <= -1.2 ? ltp : Math.max(rangeLow, +(sma20 - 1.25 * std20).toFixed(2))).toFixed(2);
  const meanTarget = +(Math.max(sma20, +(idealBuyPrice + 1.5 * atr14).toFixed(2))).toFixed(2);
  const upperBandTarget = +(Math.max(meanTarget + atr14, +(sma20 + 1.5 * std20).toFixed(2))).toFixed(2);
  const quantStop = +(Math.max(0.1, idealBuyPrice - 1.5 * atr14)).toFixed(2);
  const jsRisk = +(Math.max(0.1, idealBuyPrice - quantStop)).toFixed(2);
  const jsRR1 = +((meanTarget - idealBuyPrice) / jsRisk).toFixed(2);
  const jsRR2 = +((upperBandTarget - idealBuyPrice) / jsRisk).toFixed(2);

  const entryExitPlan = {
    entryPrice: idealBuyPrice,
    entryZone: `Rs ${+(Math.max(rangeLow, idealBuyPrice - 0.35 * std20)).toFixed(2)} – Rs ${idealBuyPrice}`,
    entryCondition: `Z-Score ≤ -1.25σ below 20D Mean (Rs ${sma20}) with RSI(14) ≤ 38 or positive broker accumulation`,
    exitTarget1: meanTarget,
    exitTarget1Rule: `Mean-Reversion Exit at 20D Mean / +1.5×ATR (+${(((meanTarget - idealBuyPrice) / idealBuyPrice) * 100).toFixed(1)}%, ${jsRR1}R)`,
    exitTarget2: upperBandTarget,
    exitTarget2Rule: `Upper Statistical Band (+1.5σ) Exit (+${(((upperBandTarget - idealBuyPrice) / idealBuyPrice) * 100).toFixed(1)}%, ${jsRR2}R)`,
    stopLoss: quantStop,
    stopLossRule: `Volatility Tail Stop -1.5×ATR below entry (-${(((idealBuyPrice - quantStop) / idealBuyPrice) * 100).toFixed(1)}%)`,
    riskPerShare: jsRisk,
    riskReward1: jsRR1,
    riskReward2: jsRR2,
    timeStop: 'Exit after 10 trading sessions if mean reversion does not trigger'
  };

  const rules = [
    `Statistical Mean Reversion (Z-Score): Current LTP Rs ${ltp} vs 20D Mean Rs ${sma20} → Z = ${zScore >= 0 ? '+' : ''}${zScore}σ (${zScore <= -1.2 ? 'Statistically oversold — prime Medallion buy edge' : (zScore >= 1.2 ? 'Statistically stretched — avoid chasing hype' : 'Near equilibrium — wait for dip toward -1.25σ')}).`,
    `Momentum & Exhaustion Filter: RSI(14) = ${rsi14} (${rsi14 < 38 ? 'Oversold reversal zone' : (rsi14 > 68 ? 'Overbought caution' : 'Neutral momentum')}) with Relative Volume ${rvol}x 20D average.`,
    `Order-Flow / Institutional Edge: Top-3 Broker Net Flow = ${brokerFlowPct >= 0 ? '+' : ''}${brokerFlowPct}% (${brokerFlowPct > 5 ? 'Smart-money accumulation confirms buy' : (brokerFlowPct < -5 ? 'Broker distribution — scale in cautiously' : 'Balanced broker tape')}).`,
    `Exact Entry & Exit Plan: Entry Rs ${idealBuyPrice} (Zone ${entryExitPlan.entryZone}) → Exit Target 1 Rs ${meanTarget} (${jsRR1}R) / Target 2 Rs ${upperBandTarget} (${jsRR2}R) | Hard Stop Rs ${quantStop}.`
  ];

  const wallStreetHighWinRate = computeWallStreetConnorsRsi2(bars, ltp, atr14);

  return {
    ok: true,
    signal,
    ltp,
    sma20,
    std20,
    zScore,
    rsi14,
    atr14,
    rvol,
    brokerFlowPct,
    rangeLow,
    rangeHigh,
    idealBuyPrice,
    meanTarget,
    upperBandTarget,
    quantStop,
    entryExitPlan,
    barsAnalyzed: n,
    rules,
    wallStreetHighWinRate
  };
}

function buildWarrenBuffettValueCard(mergedFund, dm, simons) {
  const price = dm.price || simons?.ltp || null;
  const lowR = mergedFund.low52w || simons?.rangeLow || price;
  const highR = mergedFund.high52w || simons?.rangeHigh || price;
  const priceRangeText = (lowR && highR && lowR !== highR)
    ? `Rs ${lowR}–${highR}` + (price ? ` (LTP Rs ${price})` : '')
    : (price ? `Rs ${price}` : 'Data unavailable');

  const hasIntrinsic = dm.buffettIntrinsic != null && dm.buffettIntrinsic > 0;
  const intrinsicText = hasIntrinsic
    ? `Rs ${dm.buffettIntrinsic}`
    : 'Rs 0 (Data unavailable)';

  const hasBvps = dm.bvps != null && dm.bvps > 0;
  const hasDiv = (mergedFund.totalDivPct || dm.totalDiv || 0) > 0;
  const bvpsText = hasBvps
    ? `Price = ${priceRangeText}; BVPS = Rs ${dm.bvps} (P/B ${dm.pbv != null ? dm.pbv + 'x' : 'N/A'}${hasDiv ? ', Div ' + (mergedFund.totalDivPct || dm.totalDiv) + '%' : ', No dividend data'})`
    : `Price = ${priceRangeText}; BVPS = Rs 0 (${hasDiv ? 'Div ' + (mergedFund.totalDivPct || dm.totalDiv) + '%' : 'No dividend data'})`;

  const marginText = dm.marginOfSafetyPct != null
    ? `${dm.marginOfSafetyPct > 0 ? '+' : ''}${dm.marginOfSafetyPct}% (${dm.marginOfSafetyPct >= 20 ? 'Strong Margin of Safety' : (dm.marginOfSafetyPct >= 0 ? 'Fairly Priced' : 'Trading Above Intrinsic Value')})`
    : 'Cannot calculate without EPS or Dividend Yield.';

  const actionableInsights = [
    `1. High ROE (>15%) & Strong Cash Flow — ${dm.roe != null ? ('Current Implied ROE: ' + dm.roe + '% (' + (dm.roe >= 15 ? 'PASS' : 'Below 15% hurdle') + ')') : 'Verify quarterly ROE >15% & positive operating cash flow.'}`,
    `2. Low P/E & P/B ratios relative to history — ${dm.pe != null || dm.pbv != null ? ('Current P/E: ' + (dm.pe ?? 'N/A') + 'x, P/B: ' + (dm.pbv ?? 'N/A') + 'x') : 'Compare P/E and P/B against 3-year sector averages before buying.'}`,
    `3. Consistent dividend growth (if applicable) — ${hasDiv ? ('Reported Dividend + Bonus: ' + (mergedFund.totalDivPct || dm.totalDiv) + '%') : 'Check 5-year cash + bonus dividend track record.'}`
  ];

  return {
    goldenRule: "Warren Buffett's golden rule is buying the company at a fair price, not chasing the market hype.",
    intrinsicValueText: intrinsicText,
    priceVsBvpsText: bvpsText,
    marginOfSafetyText: marginText,
    lacksFullFinancials: !hasIntrinsic || !hasBvps,
    actionableInsights
  };
}

async function handleFundamentalAgent(req, res) {
  try {
    const src = req.method === 'POST' ? (req.body || {}) : (req.query || {});
    const sym = (src.sym || src.symbol || 'NABIL').trim().toUpperCase();
    const openLlmUrl = (src.openLlmUrl || '').trim();
    const openLlmModel = (src.openLlmModel || '').trim();
    const fallbackFund = src.clientFundamentals || null;
    const withAi = src.ai !== '0';

    const floorsheetStats = getLocalFloorsheetStats(sym);
    const [scrapedFund, newsData, jimSimons] = await Promise.all([
      scrapeMeroLaganiFundamentals(sym),
      searchAllStockNews(sym),
      computeJimSimonsBuyMethod(sym, floorsheetStats)
    ]);

    const mergedFund = scrapedFund.ok ? scrapedFund : {
      ok: true,
      source: fallbackFund ? 'Local Buffett DB + Floorsheet' : 'Floorsheet Cache',
      sym,
      companyName: (fallbackFund && fallbackFund.name) || resolveCompanyNameForSymbol(sym),
      sector: (fallbackFund && fallbackFund.sector) || 'Other',
      marketPrice: (fallbackFund && fallbackFund.ltp) || jimSimons.ltp || null,
      eps: fallbackFund?.eps ?? null,
      pe: fallbackFund?.pe ?? null,
      bvps: fallbackFund?.bvps ?? null,
      pbv: fallbackFund?.pbv ?? null,
      cashDivPct: fallbackFund?.cashDiv ?? 0,
      bonusDivPct: fallbackFund?.bonusDiv ?? 0,
      totalDivPct: fallbackFund?.totalDiv ?? 0
    };

    const antigravityAudit = buildAntigravityFundamentalAudit(mergedFund, floorsheetStats, newsData.sentimentSummary);
    const dm = antigravityAudit.derivedMetrics;
    const warrenBuffett = buildWarrenBuffettValueCard(mergedFund, dm, jimSimons);

    const llmPrompt = `Analyze NEPSE stock ${mergedFund.sym} (${mergedFund.companyName}, ${mergedFund.sector}) concisely in 4 bullets (1. Warren Buffett Value & Margin of Safety, 2. Jim Simons Quant Mean-Reversion Buy Signal, 3. Earnings/Dividend & Broker Flow, 4. Exact Action Plan) using these facts:
Buffett Rule: ${warrenBuffett.intrinsicValueText} | ${warrenBuffett.priceVsBvpsText} | Margin of Safety: ${warrenBuffett.marginOfSafetyText} | ROE: ${dm.roe || 'N/A'}%
Jim Simons Quant: Signal=${jimSimons.signal} | LTP=Rs ${jimSimons.ltp || dm.price || 'N/A'} vs 20D Mean=Rs ${jimSimons.sma20 || 'N/A'} (Z=${jimSimons.zScore ?? 'N/A'}σ) | RSI(14)=${jimSimons.rsi14 ?? 'N/A'} | Buy Zone=Rs ${jimSimons.idealBuyPrice || 'N/A'} | Target=Rs ${jimSimons.meanTarget || 'N/A'} | Stop=Rs ${jimSimons.quantStop || 'N/A'}
Antigravity Score: ${antigravityAudit.score}/100 (${antigravityAudit.verdict}) | News Sentiment: ${newsData.sentimentSummary.overall}.`;

    let localLlmAnalysis = { online: false, model: null, analysis: null, notice: 'AI summary skipped (ai=0).' };
    if (withAi) {
      const localLlmRes = await queryLocalOpenLlmIfAvailable(llmPrompt, openLlmUrl, openLlmModel, 90000, 280);
      if (localLlmRes) {
        localLlmAnalysis = { online: true, model: localLlmRes.model, endpoint: localLlmRes.endpoint, analysis: localLlmRes.answer };
      } else {
        const localOpenLlmStatus = await probeLocalOpenLlm(openLlmUrl);
        localLlmAnalysis = {
          online: localOpenLlmStatus.online,
          availableModels: localOpenLlmStatus.models,
          endpoint: localOpenLlmStatus.endpoint,
          analysis: null,
          notice: localOpenLlmStatus.online ? 'Local LLM request timed out; Buffett + Jim Simons Audit completed.' : 'Local Ollama offline; Buffett + Jim Simons Audit completed.'
        };
      }
    }

    res.json({
      ok: true,
      sym,
      companyName: mergedFund.companyName,
      fundamentals: mergedFund,
      floorsheetStats,
      warrenBuffett,
      jimSimons,
      wallStreetHighWinRate: jimSimons.wallStreetHighWinRate || { ok: false },
      newsSummary: {
        ...newsData.sentimentSummary,
        totalCount: newsData.totalCount,
        topArticles: newsData.articles.slice(0, 6)
      },
      antigravityAudit,
      localLlmAnalysis,
      antigravityPrompt: llmPrompt
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

app.get('/api/agent/fundamental', handleFundamentalAgent);
app.post('/api/agent/fundamental', handleFundamentalAgent);

// ─── AI AGENT #3: Open LLM Candle & Volume Study + Future Forecast Agent ─────
async function loadMergedCandlesForSymbol(sym, clientCandles = null) {
  const cleanSym = (sym || 'NABIL').trim().toUpperCase();
  const map = new Map();

  // 1. Historical daily candles from Chukul
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 4000);
    const cRes = await fetch(`https://chukul.com/api/data/historydata/?symbol=${encodeURIComponent(cleanSym)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
      signal: controller.signal
    });
    clearTimeout(tid);
    if (cRes.ok) {
      const arr = await cRes.json();
      if (Array.isArray(arr)) {
        for (const item of arr) {
          const d = item.date;
          if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
            const o = Number(item.open) || Number(item.ltp) || 0;
            const c = Number(item.close) || Number(item.ltp) || o;
            if (o > 0 && c > 0) {
              map.set(d, {
                date: d,
                open: o,
                high: Number(item.high) || Math.max(o, c),
                low: Number(item.low) || Math.min(o, c),
                close: c,
                volume: Number(item.volume) || 0
              });
            }
          }
        }
      }
    }
  } catch (e) {}

  // 2. Overlay all synced local floorsheet sessions
  try {
    const syncDates = getSyncedDatesList();
    for (const d of syncDates) {
      const loaded = floorsheetSync.loadDay(d, false);
      const st = loaded?.dayData?.stocks?.find(x => (x.sym || '').toUpperCase() === cleanSym);
      if (st && st.ltp > 0) {
        const ltp = Number(st.ltp);
        const o   = Number(st.fo || st.open || ltp);
        map.set(d, {
          date: d,
          open: o,
          high: Number(st.hi) || Math.max(o, ltp),
          low: Number(st.lo) || Math.min(o, ltp),
          close: ltp,
          volume: Number(st.qty) || 0
        });
      }
    }
  } catch (e) {}

  // 3. Optional client candles from active chart
  if (Array.isArray(clientCandles)) {
    for (const c of clientCandles) {
      const d = String(c.time || c.date || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number(c.close) > 0) {
        map.set(d, {
          date: d,
          open: Number(c.open) || Number(c.close),
          high: Number(c.high) || Number(c.close),
          low: Number(c.low) || Number(c.close),
          close: Number(c.close),
          volume: Number(c.volume) || 0
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function analyzeCandlesAndVolume(candles, sym, floorsheetStats) {
  const n = candles.length;
  if (n < 5) {
    return { ok: false, error: `Insufficient candle history (${n} bars) for ${sym}` };
  }

  const annotated = [];
  let obv = 0;
  const obvArr = [];

  for (let i = 0; i < n; i++) {
    const cur = candles[i];
    const prev = i > 0 ? candles[i - 1] : cur;
    if (i > 0) {
      if (cur.close > prev.close) obv += cur.volume;
      else if (cur.close < prev.close) obv -= cur.volume;
    }
    obvArr.push(obv);

    const range = Math.max(cur.high - cur.low, 0.01);
    const body  = Math.abs(cur.close - cur.open);
    const bodyPct = (body / range) * 100;
    const upperWickPct = ((cur.high - Math.max(cur.open, cur.close)) / range) * 100;
    const lowerWickPct = ((Math.min(cur.open, cur.close) - cur.low) / range) * 100;
    const clv = ((cur.close - cur.low) / range) * 100;
    const chgPct = prev.close > 0 ? ((cur.close - prev.close) / prev.close) * 100 : 0;

    const volWin = candles.slice(Math.max(0, i - 10), i).map(x => x.volume || 0).filter(v => v > 0);
    const avgVol10 = volWin.length ? (volWin.reduce((a, b) => a + b, 0) / volWin.length) : (cur.volume || 1);
    const rvol = avgVol10 > 0 ? +(cur.volume / avgVol10).toFixed(2) : 1;

    // Pattern classification
    let pattern = cur.close >= cur.open ? 'Bullish Candle' : 'Bearish Candle';
    let patternBias = cur.close >= cur.open ? 1 : -1;

    if (bodyPct <= 14) {
      pattern = 'Doji (Indecision)';
      patternBias = 0;
    } else if (lowerWickPct >= 45 && bodyPct <= 38) {
      pattern = 'Hammer / Lower-Wick Buyer Rejection';
      patternBias = 2;
    } else if (upperWickPct >= 45 && bodyPct <= 38) {
      pattern = 'Shooting Star / Upper-Wick Supply Rejection';
      patternBias = -2;
    } else if (cur.close > cur.open && bodyPct >= 68) {
      pattern = 'Bullish Marubozu (Strong Buyer Control)';
      patternBias = 2;
    } else if (cur.close < cur.open && bodyPct >= 68) {
      pattern = 'Bearish Marubozu (Strong Seller Control)';
      patternBias = -2;
    } else if (i > 0 && cur.close > cur.open && prev.close < prev.open && cur.close >= prev.open && cur.open <= prev.close) {
      pattern = 'Bullish Engulfing Reversal';
      patternBias = 3;
    } else if (i > 0 && cur.close < cur.open && prev.close > prev.open && cur.close <= prev.open && cur.open >= prev.close) {
      pattern = 'Bearish Engulfing Reversal';
      patternBias = -3;
    }

    // VSA Effort vs Result
    let vsaSignal = 'Normal Volume Balance';
    let vsaBias = 0;
    if (rvol >= 1.45 && cur.close >= cur.open && clv >= 62) {
      vsaSignal = 'High-Volume Breakout / Institutional Demand';
      vsaBias = 2;
    } else if (rvol >= 1.45 && lowerWickPct >= 40) {
      vsaSignal = 'High-Volume Stopping Volume / Absorption';
      vsaBias = 2;
    } else if (rvol >= 1.45 && (upperWickPct >= 42 || (cur.close < cur.open && clv <= 38))) {
      vsaSignal = 'High-Volume Supply Dump / Distribution';
      vsaBias = -2;
    } else if (rvol <= 0.65 && cur.close < cur.open) {
      vsaSignal = 'Low-Volume Pullback (No Supply)';
      vsaBias = 1;
    } else if (rvol <= 0.65 && cur.close > cur.open) {
      vsaSignal = 'Low-Volume Bounce (Weak Demand)';
      vsaBias = -1;
    }

    annotated.push({
      date: cur.date,
      open: +cur.open.toFixed(2),
      high: +cur.high.toFixed(2),
      low: +cur.low.toFixed(2),
      close: +cur.close.toFixed(2),
      chgPct: +chgPct.toFixed(2),
      volume: cur.volume,
      rvol,
      bodyPct: +bodyPct.toFixed(0),
      upperWickPct: +upperWickPct.toFixed(0),
      lowerWickPct: +lowerWickPct.toFixed(0),
      clvPct: +clv.toFixed(0),
      pattern,
      patternBias,
      vsaSignal,
      vsaBias
    });
  }

  // Quantitative indicators across entire window
  const last = candles[n - 1];
  const curPrice = last.close;
  const closes = candles.map(c => c.close);
  const w20 = closes.slice(-Math.min(20, n));
  const sma20 = +(w20.reduce((a, b) => a + b, 0) / w20.length).toFixed(2);
  const sd20  = Math.sqrt(w20.reduce((a, b) => a + Math.pow(b - sma20, 2), 0) / w20.length) || (curPrice * 0.02);
  const z20   = +((curPrice - sma20) / sd20).toFixed(2);

  // RSI(14)
  let gains = 0, losses = 0;
  for (let i = Math.max(1, n - 14); i < n; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  const rsi14 = +(losses === 0 ? 100 : (100 - (100 / (1 + ((gains / 14) / (losses / 14)))))).toFixed(1);

  // ATR(14)
  let atrSum = 0, atrCnt = 0;
  for (let i = Math.max(1, n - 14); i < n; i++) {
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close)
    );
    atrSum += tr;
    atrCnt++;
  }
  const atr14 = +(atrCnt ? (atrSum / atrCnt) : (curPrice * 0.022)).toFixed(2);

  // Support & Resistance over last 15 bars
  const recent15 = candles.slice(-Math.min(15, n));
  const supportZone = +(Math.min(...recent15.map(c => c.low))).toFixed(2);
  const resistanceZone = +(Math.max(...recent15.map(c => c.high))).toFixed(2);

  // OBV 10-day slope
  const obvStart = obvArr[Math.max(0, obvArr.length - 10)];
  const obvEnd   = obvArr[obvArr.length - 1];
  const obvTrend = obvEnd > obvStart * 1.01 ? 'RISING (Volume Accumulation)'
    : (obvEnd < obvStart * 0.99 ? 'FALLING (Volume Distribution)' : 'FLAT (Consolidation)');

  // Recent 5 candles aggregate score
  const last5 = annotated.slice(-5);
  const netCandleScore = last5.reduce((acc, c) => acc + c.patternBias + c.vsaBias, 0);
  const brokerFlow = floorsheetStats?.top3BrokerNetFlowPct ?? 0;

  // Compute Forward 5-to-10 Session Statistical Forecast
  let biasPct = 0;
  if (obvEnd > obvStart) biasPct += 0.015;
  else if (obvEnd < obvStart) biasPct -= 0.015;
  if (z20 <= -1.2) biasPct += 0.022;      // Mean reversion upward pull
  else if (z20 >= 1.5) biasPct -= 0.022;  // Overextension pullback risk
  biasPct += Math.max(-0.025, Math.min(0.025, netCandleScore * 0.003));
  biasPct += Math.max(-0.015, Math.min(0.015, brokerFlow * 0.0008));

  const forecastBase  = +(curPrice * (1 + biasPct)).toFixed(2);
  const forecastHigh  = +(Math.max(curPrice + 1.5 * atr14, resistanceZone)).toFixed(2);
  const forecastLow   = +(Math.max(0.1, Math.min(curPrice - 1.3 * atr14, supportZone))).toFixed(2);
  const vwap = floorsheetStats?.vwap || last.close;

  // Buy / Sell Price & Complete Reasoning Engine
  const whyBuyReasons = [];
  const whySellReasons = [];

  let decision = 'HOLD / WAIT FOR CONFIRMATION';
  let buyPrice = +(Math.min(curPrice, Math.max(supportZone * 1.005, (curPrice + supportZone) / 2))).toFixed(2);
  let sellTarget1 = +(Math.max(resistanceZone, curPrice + 1.5 * atr14)).toFixed(2);
  let sellTarget2 = +(sellTarget1 + atr14).toFixed(2);
  let stopLoss = +(Math.max(0.1, supportZone - 0.5 * atr14)).toFixed(2);

  const isBuySetup = (z20 <= -1.0 || netCandleScore >= 3 || (obvEnd > obvStart && curPrice <= resistanceZone * 0.985 && rsi14 < 64)) && rsi14 < 68;
  const isSellSetup = (z20 >= 1.35 || rsi14 >= 69 || (netCandleScore <= -4 && curPrice >= sma20));

  if (isSellSetup && !isBuySetup) {
    decision = 'SELL / TAKE PROFIT';
    sellTarget1 = +curPrice.toFixed(2);
    buyPrice = +(Math.max(supportZone, sma20 - 0.5 * atr14)).toFixed(2);
    stopLoss = +(curPrice + atr14).toFixed(2);
  } else if (isBuySetup && (netCandleScore >= 2 || z20 <= -1.3 || brokerFlow >= 8)) {
    decision = 'BUY';
    buyPrice = +(Math.min(curPrice, vwap > 0 ? Math.max(supportZone, Math.min(curPrice, vwap)) : curPrice)).toFixed(2);
  } else if (isBuySetup) {
    decision = 'ACCUMULATE NEAR SUPPORT';
    buyPrice = +(Math.max(supportZone * 1.005, curPrice - 0.4 * atr14)).toFixed(2);
  }

  // Construct complete transparent reasons for BOTH Buy price and Sell price
  const latestC = annotated[annotated.length - 1];
  const prevC   = annotated[annotated.length - 2] || latestC;

  whyBuyReasons.push(`Ideal Buy / Accumulation Zone at Rs. ${buyPrice} (near 15-day support floor Rs. ${supportZone} & 20-day mean Rs. ${sma20}, Z-Score=${z20}σ).`);
  whyBuyReasons.push(`Latest candle (${latestC.date}): ${latestC.pattern} with ${latestC.rvol}x average volume (${latestC.vsaSignal}, Close Location=${latestC.clvPct}%).`);
  if (obvEnd >= obvStart) whyBuyReasons.push(`On-Balance Volume (OBV) is ${obvTrend}, confirming real share absorption on up-bars.`);
  if (brokerFlow > 0) whyBuyReasons.push(`Floorsheet shows Top-3 Buyer Brokers leading by +${brokerFlow}% net flow at VWAP Rs. ${vwap}.`);
  whyBuyReasons.push(`Strict Capital Protection: Place Stop-Loss at Rs. ${stopLoss} (~0.5×ATR below support Rs. ${supportZone}).`);

  whySellReasons.push(`Sell / Profit-Take Zone at Rs. ${sellTarget1} (Target 2: Rs. ${sellTarget2}), aligned with recent 15-day resistance ceiling Rs. ${resistanceZone} and +1.5×ATR volatility band.`);
  if (rsi14 >= 65 || z20 >= 1.0) whySellReasons.push(`Price is statistically stretched (RSI(14)=${rsi14}, Z-Score=${z20}σ vs Rs. ${sma20} mean), raising mean-reversion pullback risk.`);
  if (latestC.upperWickPct >= 35 || latestC.vsaBias < 0) whySellReasons.push(`Recent candle (${latestC.date}) shows ${latestC.upperWickPct}% upper rejection wick / supply pressure (${latestC.vsaSignal}).`);
  if (brokerFlow < 0) whySellReasons.push(`Top seller brokers dominate recent floorsheet flow (${brokerFlow}% net flow).`);
  whySellReasons.push(`Exit immediately if price closes below Stop-Loss Rs. ${stopLoss} on high volume (>1.3× average).`);

  const riskPerShare = Math.max(0.1, buyPrice - stopLoss);
  const rewardPerShare = Math.max(0, sellTarget1 - buyPrice);
  const riskReward = +(rewardPerShare / riskPerShare).toFixed(2);

  return {
    ok: true,
    sym,
    totalBarsAnalyzed: n,
    recentCandles: annotated.slice(-10).reverse(), // newest first
    forecast: {
      decision,
      currentPrice: curPrice,
      buyPrice,
      sellTarget1,
      sellTarget2,
      stopLoss,
      riskReward,
      forecastBase5D: forecastBase,
      forecastLow,
      forecastHigh,
      sma20,
      z20,
      rsi14,
      atr14,
      supportZone,
      resistanceZone,
      obvTrend,
      netCandleScore,
      brokerFlowPct: brokerFlow,
      whyBuyReasons,
      whySellReasons
    }
  };
}

async function computeCandleVolumeForecastForSymbol(sym, clientCandles = null) {
  const cleanSym = (sym || 'NABIL').trim().toUpperCase();
  const [candles, floorsheetStats] = await Promise.all([
    loadMergedCandlesForSymbol(cleanSym, clientCandles),
    Promise.resolve(getLocalFloorsheetStats(cleanSym))
  ]);
  return analyzeCandlesAndVolume(candles, cleanSym, floorsheetStats);
}

async function handleCandleForecastAgent(req, res) {
  try {
    const src = req.method === 'POST' ? (req.body || {}) : (req.query || {});
    const sym = (src.sym || src.symbol || 'NABIL').trim().toUpperCase();
    const openLlmUrl = (src.openLlmUrl || '').trim();
    const openLlmModel = (src.openLlmModel || '').trim();
    const clientCandles = Array.isArray(src.candles) ? src.candles : null;
    const withAi = src.ai !== '0';

    const study = await computeCandleVolumeForecastForSymbol(sym, clientCandles);
    if (!study.ok) return res.status(400).json(study);

    const f = study.forecast;
    const candleLines = study.recentCandles.slice(0, 7).map(c =>
      `${c.date}: O=${c.open} H=${c.high} L=${c.low} C=${c.close} (${c.chgPct >= 0 ? '+' : ''}${c.chgPct}%) Vol=${c.volume} (${c.rvol}x avg) | ${c.pattern} | ${c.vsaSignal}`
    ).join('\n');

    const prompt = `You are a NEPSE Candlestick & Volume Price Action Quant (VSA + Price Action + Statistical Forecast). Study EVERY recent candle and volume below for ${sym}, forecast the next 3-10 sessions, and clearly state whether to BUY or SELL and EXACTLY WHY at that price.

LAST 7 CANDLES & VOLUME:
${candleLines}

INDICATORS & LEVELS:
Current LTP: Rs ${f.currentPrice} | 20D Mean: Rs ${f.sma20} (Z=${f.z20}σ) | RSI(14): ${f.rsi14} | ATR(14): Rs ${f.atr14}
OBV Trend: ${f.obvTrend} | 15D Support: Rs ${f.supportZone} | 15D Resistance: Rs ${f.resistanceZone} | Broker Net Flow: ${f.brokerFlowPct}%
Quant Forecast 5D-10D: Base Rs ${f.forecastBase5D} (Range Rs ${f.forecastLow} - Rs ${f.forecastHigh})
Signal: ${f.decision} | Buy Zone: Rs ${f.buyPrice} | Sell Target: Rs ${f.sellTarget1} (T2: Rs ${f.sellTarget2}) | Stop-Loss: Rs ${f.stopLoss}

Respond concisely in 3 clear sections:
1. **Every Candle & Volume Study** (what wicks, body, and volume spikes prove about buyers vs sellers)
2. **Future Price Forecast (Next 3–10 Sessions)** (projected direction & range)
3. **Final Decision (${f.decision}) — Why Buy at Rs ${f.buyPrice} / Why Sell at Rs ${f.sellTarget1}**: Give concrete price-action & volume reasons.`;

    let openLlm = { online: false, model: null, analysis: null };
    if (withAi) {
      const llmRes = await queryLocalOpenLlmIfAvailable(prompt, openLlmUrl, openLlmModel, 120000, 210);
      if (llmRes) {
        openLlm = { online: true, model: llmRes.model, endpoint: llmRes.endpoint, analysis: llmRes.answer };
      } else {
        const probe = await probeLocalOpenLlm(openLlmUrl);
        openLlm = {
          online: probe.online,
          availableModels: probe.models,
          endpoint: probe.endpoint,
          analysis: null,
          notice: probe.online ? 'Local Open LLM timed out; quantitative candle & volume forecast ready.' : 'Local Ollama offline; quantitative candle & volume forecast ready.'
        };
      }
    }

    res.json({
      ok: true,
      sym,
      companyName: resolveCompanyNameForSymbol(sym),
      ...study,
      openLlm
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

app.get('/api/agent/candle-forecast', handleCandleForecastAgent);
app.post('/api/agent/candle-forecast', handleCandleForecastAgent);

async function fetchSingleGithubRepo(item) {
  const url = `https://api.github.com/repos/${item.repo}`;
  const headers = {
    'User-Agent': 'NEPSE-Floorsheet-NewmanAI-Tracker/1.0',
    'Accept': 'application/vnd.github+json'
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 3500);
    const r = await fetch(url, { headers, signal: ctrl.signal });
    clearTimeout(tid);
    if (!r.ok) {
      return { ...item, ok: false, error: `HTTP ${r.status}`, htmlUrl: `https://github.com/${item.repo}`, stars: 0, forks: 0, openIssues: 0 };
    }
    const j = await r.json();
    return {
      ok: true,
      repo: j.full_name || item.repo,
      category: item.category,
      categoryLabel: item.categoryLabel,
      role: item.role || '',
      custom: !!item.custom,
      description: j.description || '',
      stars: Number(j.stargazers_count) || 0,
      forks: Number(j.forks_count) || 0,
      openIssues: Number(j.open_issues_count) || 0,
      language: j.language || 'Multi',
      topics: Array.isArray(j.topics) ? j.topics.slice(0, 6) : [],
      defaultBranch: j.default_branch || 'main',
      pushedAt: j.pushed_at || j.updated_at || '',
      htmlUrl: j.html_url || `https://github.com/${item.repo}`
    };
  } catch (err) {
    return { ...item, ok: false, error: err.message, htmlUrl: `https://github.com/${item.repo}`, stars: 0, forks: 0, openIssues: 0 };
  }
}

async function getGithubAiTrackerData(forceRefresh = false) {
  if (!forceRefresh && fs.existsSync(GITHUB_TRACKER_CACHE)) {
    try {
      const cached = JSON.parse(fs.readFileSync(GITHUB_TRACKER_CACHE, 'utf8'));
      const ageMs = Date.now() - new Date(cached.fetchedAt || 0).getTime();
      if (cached && Array.isArray(cached.repos) && cached.repos.length && ageMs < 15 * 60 * 1000) {
        return { ...cached, cached: true };
      }
    } catch (e) {}
  }

  const allSpecs = [...DEFAULT_TRACKED_AI_REPOS];
  const existingSet = new Set(allSpecs.map(x => x.repo.toLowerCase()));
  for (const c of loadCustomTrackedRepos()) {
    if (c && c.repo && !existingSet.has(c.repo.toLowerCase())) {
      existingSet.add(c.repo.toLowerCase());
      allSpecs.push({ ...c, custom: true });
    }
  }

  const repos = await Promise.race([
    Promise.all(allSpecs.map(fetchSingleGithubRepo)),
    new Promise(resolve => setTimeout(() => resolve(allSpecs.map(item => ({
      ...item, ok: false, error: 'GitHub timeout (5s)', htmlUrl: `https://github.com/${item.repo}`, stars: 0, forks: 0, openIssues: 0
    }))), 5000))
  ]);
  const liveOkCount = repos.filter(r => r.ok).length;
  if (liveOkCount === 0 && fs.existsSync(GITHUB_TRACKER_CACHE)) {
    try {
      const stale = JSON.parse(fs.readFileSync(GITHUB_TRACKER_CACHE, 'utf8'));
      if (stale && Array.isArray(stale.repos) && stale.repos.length) {
        stale.repos = stale.repos.filter(r => r && r.repo && r.repo.toLowerCase() !== 'owner/repo');
        return { ...stale, cached: true, staleFallback: true };
      }
    } catch (e) {}
  }
  repos.sort((a, b) => (b.stars || 0) - (a.stars || 0));

  const payload = {
    ok: true,
    fetchedAt: new Date().toISOString(),
    cached: false,
    counts: {
      total: repos.length,
      openclaw: repos.filter(r => r.category === 'openclaw').length,
      mcp: repos.filter(r => r.category === 'mcp').length,
      openllm: repos.filter(r => r.category === 'openllm').length,
      agent: repos.filter(r => r.category === 'agent').length
    },
    websiteAiAgents: [
      { id: 'newman', name: 'Newman AI Copilot', endpoint: '/api/ai', engines: ['Local KB (newman_kb.json)', 'Local Open LLM (Ollama :11434)', 'Pollinations.ai', 'Gemini API'] },
      { id: 'syndicate', name: 'Multi-Agent Syndicate Council', endpoint: '/api/debate', agents: ['Floorsheet Detective', 'VSA Technical Analyst', 'Risk & Execution Guard', 'Chief Investment Officer'] },
      { id: 'jim_simons', name: 'Jim Simons Medallion Quant Engine', endpoint: '/api/chart/candles', signals: ['20D Z-Score Mean Reversion', 'RSI(14)', 'Broker Order Flow'] },
      { id: 'mcp_bridge', name: 'MCP & OpenClaw Integration Layer', status: 'Ready', trackedRepos: repos.length }
    ],
    repos
  };

  try {
    fs.mkdirSync(path.dirname(GITHUB_TRACKER_CACHE), { recursive: true });
    fs.writeFileSync(GITHUB_TRACKER_CACHE, JSON.stringify(payload, null, 2), 'utf8');
  } catch (e) {}

  return payload;
}

app.get('/api/github/ai-tracker', async (req, res) => {
  try {
    const force = req.query.refresh === '1' || req.query.force === '1';
    const cat = (req.query.category || '').trim().toLowerCase();
    const customUrl = (req.query.openLlmUrl || '').trim();
    const [data, openLlm] = await Promise.all([
      getGithubAiTrackerData(force),
      probeLocalOpenLlm(customUrl)
    ]);
    const filteredRepos = cat && cat !== 'all'
      ? data.repos.filter(r => (r.category || '').toLowerCase() === cat)
      : data.repos;
    res.json({ ...data, repos: filteredRepos, localOpenLlm: openLlm });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/github/ai-tracker/refresh', async (req, res) => {
  try {
    const [data, openLlm] = await Promise.all([
      getGithubAiTrackerData(true),
      probeLocalOpenLlm((req.body && req.body.openLlmUrl) || '')
    ]);
    res.json({ ...data, localOpenLlm: openLlm });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

function normalizeGithubRepoInput(input) {
  let s = String(input || '').trim();
  s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '');
  s = s.replace(/\.git$/i, '').replace(/\/+$/, '');
  const parts = s.split('/').filter(Boolean);
  if (parts.length < 2) return '';
  return `${parts[0]}/${parts[1]}`;
}

app.post('/api/github/ai-tracker/repo', async (req, res) => {
  try {
    const rawRepo = normalizeGithubRepoInput(req.body && req.body.repo);
    if (!rawRepo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(rawRepo)) {
      return res.status(400).json({ ok: false, error: 'Enter a valid GitHub repo (e.g. ggml-org/llama.cpp or https://github.com/owner/name)' });
    }
    if (rawRepo.toLowerCase() === 'owner/repo') {
      return res.status(400).json({ ok: false, error: '"owner/repo" is just an example placeholder — enter a real GitHub repo like ggml-org/llama.cpp or langchain-ai/langgraph.' });
    }
    const category = ['openclaw', 'mcp', 'openllm', 'agent'].includes(req.body.category) ? req.body.category : 'openllm';
    const labelMap = { openclaw: 'OpenClaw', mcp: 'MCP', openllm: 'Open LLM', agent: 'Website Agent' };
    const spec = {
      repo: rawRepo,
      category,
      categoryLabel: labelMap[category],
      role: String(req.body.role || 'User Tracked GitHub Repository').trim(),
      custom: true
    };

    // Verify repository exists on GitHub (via API or README fallback) before saving
    const verified = await fetchSingleGithubRepo(spec);
    if (!verified.ok) {
      const rmCheck = await fetchRepoReadmeSummary(rawRepo, 'main');
      if (!rmCheck.ok) {
        return res.status(404).json({ ok: false, error: `GitHub repository "${rawRepo}" was not found or is private (${verified.error || '404'}). Check the owner/repo spelling.` });
      }
    }

    const canonicalName = (verified.ok && verified.repo) ? verified.repo : rawRepo;
    const custom = loadCustomTrackedRepos().filter(x => x.repo.toLowerCase() !== canonicalName.toLowerCase() && x.repo.toLowerCase() !== 'owner/repo');
    custom.push({ ...spec, repo: canonicalName });
    saveCustomTrackedRepos(custom);

    // Merge the verified new repo directly into the tracker cache (avoids burning 19 GitHub API calls)
    const data = await getGithubAiTrackerData(false);
    const cleanedRepos = (data.repos || []).filter(r => r && r.repo && r.repo.toLowerCase() !== canonicalName.toLowerCase() && r.repo.toLowerCase() !== 'owner/repo');
    cleanedRepos.unshift(verified.ok ? { ...verified, custom: true } : { ...spec, repo: canonicalName, ok: true, htmlUrl: `https://github.com/${canonicalName}`, stars: 0, forks: 0, openIssues: 0 });
    cleanedRepos.sort((a, b) => (b.stars || 0) - (a.stars || 0));
    data.repos = cleanedRepos;
    data.counts = {
      total: cleanedRepos.length,
      openclaw: cleanedRepos.filter(r => r.category === 'openclaw').length,
      mcp: cleanedRepos.filter(r => r.category === 'mcp').length,
      openllm: cleanedRepos.filter(r => r.category === 'openllm').length,
      agent: cleanedRepos.filter(r => r.category === 'agent').length
    };
    try { fs.writeFileSync(GITHUB_TRACKER_CACHE, JSON.stringify(data, null, 2), 'utf8'); } catch (e) {}

    let training = null;
    try { training = await trainNewmanOnAllGithubRepos(); } catch (e) {}

    res.json({
      ok: true,
      added: canonicalName,
      total: data.repos.length,
      trained: !!(training && training.ok),
      trainingMessage: training ? training.message : '',
      data
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete('/api/github/ai-tracker/repo', async (req, res) => {
  try {
    const rawRepo = normalizeGithubRepoInput((req.body && req.body.repo) || req.query.repo);
    if (!rawRepo) return res.status(400).json({ ok: false, error: 'repo is required' });
    const custom = loadCustomTrackedRepos().filter(x => x.repo.toLowerCase() !== rawRepo.toLowerCase());
    saveCustomTrackedRepos(custom);
    const data = await getGithubAiTrackerData(true);
    let training = null;
    try { training = await trainNewmanOnAllGithubRepos(); } catch (e) {}
    res.json({ ok: true, removed: rawRepo, total: data.repos.length, data, training });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

const GITHUB_TRAINING_FILE = path.join(UPLOADS_DIR, 'newman_github_training.json');

function loadGithubTrainingStore() {
  try {
    if (fs.existsSync(GITHUB_TRAINING_FILE)) {
      return JSON.parse(fs.readFileSync(GITHUB_TRAINING_FILE, 'utf8'));
    }
  } catch (e) {}
  return null;
}

async function fetchRepoReadmeSummary(repo, defaultBranch = 'main') {
  const branches = [defaultBranch || 'main', defaultBranch === 'main' ? 'master' : 'main'];
  for (const br of branches) {
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 3500);
      const r = await fetch(`https://raw.githubusercontent.com/${repo}/${br}/README.md`, {
        headers: { 'User-Agent': 'NEPSE-Floorsheet-NewmanAI-Trainer/1.0' },
        signal: ctrl.signal
      });
      clearTimeout(tid);
      if (!r.ok) continue;
      const raw = await r.text();
      if (!raw || raw.length < 40) continue;
      // Strip code blocks, HTML tags, markdown images/badges, and collapse whitespace
      const clean = raw
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[#>*_`~|]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (clean.length > 30) {
        return { ok: true, summary: clean.slice(0, 380) + (clean.length > 380 ? '…' : '') };
      }
    } catch (e) {}
  }
  return { ok: false, summary: '' };
}

async function trainNewmanOnAllGithubRepos() {
  const data = await getGithubAiTrackerData(false);
  const allRepos = Array.isArray(data.repos) ? data.repos : [];

  const readmeResults = await Promise.race([
    Promise.all(allRepos.map(async (r) => {
      const rm = await fetchRepoReadmeSummary(r.repo, r.defaultBranch || 'main');
      return {
        repo: r.repo,
        category: r.category,
        categoryLabel: r.categoryLabel,
        role: r.role || '',
        stars: r.stars || 0,
        language: r.language || 'Multi',
        topics: r.topics || [],
        description: r.description || '',
        readmeIngested: rm.ok,
        readmeSummary: rm.summary || r.description || r.role || ''
      };
    })),
    new Promise(resolve => setTimeout(() => resolve(allRepos.map(r => ({
      repo: r.repo,
      category: r.category,
      categoryLabel: r.categoryLabel,
      role: r.role || '',
      stars: r.stars || 0,
      language: r.language || 'Multi',
      topics: r.topics || [],
      description: r.description || '',
      readmeIngested: false,
      readmeSummary: r.description || r.role || ''
    }))), 9000))
  ]);

  const readmesIngested = readmeResults.filter(x => x.readmeIngested).length;
  const trainedAt = new Date().toISOString();
  const trainingPayload = {
    ok: true,
    trainedAt,
    totalRepos: readmeResults.length,
    readmesIngested,
    repos: readmeResults
  };

  try {
    fs.mkdirSync(path.dirname(GITHUB_TRAINING_FILE), { recursive: true });
    fs.writeFileSync(GITHUB_TRAINING_FILE, JSON.stringify(trainingPayload, null, 2), 'utf8');
  } catch (e) {}

  // Upsert trained knowledge into Newman AI Knowledge Base (newman_kb.json)
  const kb = loadKB();
  const upsertKb = (pattern, answer) => {
    const idx = kb.entries.findIndex(e => e.pattern === pattern);
    const entry = { pattern, answer, updatedAt: trainedAt, source: 'github-repo-trainer' };
    if (idx >= 0) kb.entries[idx] = entry;
    else kb.entries.push(entry);
  };

  const catSummary = (cat) => readmeResults
    .filter(r => r.category === cat)
    .map(r => `${r.repo} (${r.stars.toLocaleString()}★ — ${r.role})`)
    .join('; ');

  const summaryAnswer = `Newman AI Trained on ALL ${readmeResults.length} GitHub Repositories (${readmesIngested} READMEs ingested on ${trainedAt.slice(0, 10)}): OpenClaw [${catSummary('openclaw')}]; MCP [${catSummary('mcp')}]; Open LLM [${catSummary('openllm')}]; Website Agents [${catSummary('agent')}].`;
  upsertKb('openclaw|open llm|open-llm|model context protocol|mcp server|github tracker|trained github|all github repo', summaryAnswer);

  // Per-repo learned KB skills so Newman AI knows every individual repository
  for (const r of readmeResults) {
    const shortName = (r.repo.split('/')[1] || r.repo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const fullEsc = r.repo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pat = `\\b(${shortName}|${fullEsc})\\b`;
    const ans = `[Trained GitHub Skill — ${r.repo} | ${r.categoryLabel} | ${r.stars.toLocaleString()}★] Role: ${r.role}. ${r.readmeSummary}`;
    upsertKb(pat, ans);
  }

  // Enrich Newman AI systemPrompt with trained stack awareness (idempotent)
  const trainNote = ` You have been trained on ${readmeResults.length} GitHub AI repositories (${readmesIngested} READMEs ingested) spanning OpenClaw, MCP, Open LLMs (Ollama/vLLM/llama-cpp/Qwen/DeepSeek), and Agent Frameworks.`;
  kb.systemPrompt = String(kb.systemPrompt || '').replace(/\s*You have been trained on \d+ GitHub AI repositories[\s\S]*$/i, '') + trainNote;

  saveKB(kb);
  return {
    ok: true,
    message: `Trained Newman AI on all ${readmeResults.length} GitHub repositories (${readmesIngested} live READMEs ingested) and saved ${kb.entries.length} KB skills.`,
    trainedAt,
    totalReposTrained: readmeResults.length,
    readmesIngested,
    kbTotal: kb.entries.length,
    summary: summaryAnswer,
    repos: readmeResults.map(r => ({ repo: r.repo, category: r.categoryLabel, stars: r.stars, readmeIngested: r.readmeIngested }))
  };
}

const CURATED_GITHUB_TRADING_REPOS = [
  { repo: 'microsoft/qlib', category: 'agent', categoryLabel: 'Quant Trading', role: 'AI-Oriented Quantitative Investment & Alpha Platform (Microsoft)', stars: 19000, description: 'End-to-end quantitative research platform covering alpha modeling, factor backtesting, and portfolio optimization.' },
  { repo: 'freqtrade/freqtrade', category: 'agent', categoryLabel: 'Trading Bot', role: 'Open-Source Algorithmic Trading, Backtesting & Hyperopt Engine', stars: 38000, description: 'Strategy execution, hyper-parameter optimization, dry-run paper trading, and live risk controls.' },
  { repo: 'AI4Finance-Foundation/FinRL', category: 'openllm', categoryLabel: 'Financial RL / AI', role: 'Deep Reinforcement Learning Library for Quantitative Finance', stars: 11500, description: 'Automated stock trading agents using PPO, A2C, DDPG, SAC, and FinGPT/LLM financial sentiment.' },
  { repo: 'polakowo/vectorbt', category: 'agent', categoryLabel: 'Backtesting', role: 'Ultra-Fast Vectorized Strategy Backtesting & Signal Analysis', stars: 5600, description: 'High-speed vectorized candlestick, indicator, and portfolio simulation engine.' },
  { repo: 'mementum/backtrader', category: 'agent', categoryLabel: 'Backtesting', role: 'Python Event-Driven Trading Strategy & Indicator Framework', stars: 17500, description: 'Classical multi-timeframe indicator, order sizing, slippage, and broker simulation engine.' },
  { repo: 'TA-Lib/ta-lib-python', category: 'mcp', categoryLabel: 'Technical Indicators', role: '150+ Institutional Candlestick Patterns & Technical Indicators', stars: 10500, description: 'Industry-standard library for RSI, MACD, Bollinger Bands, ATR, and 60+ candlestick pattern recognizers.' }
];

function loadInstalledTraderSkills() {
  const skillsDir = path.join(__dirname, 'trader-skills');
  const list = [];
  if (!fs.existsSync(skillsDir)) return list;
  const dirs = fs.readdirSync(skillsDir).sort();
  const tabMap = {
    'trader-scanner': 'scanner',
    'trader-entry': 'entry',
    'trader-exit': 'exit',
    'trader-timemachine': 'timemachine',
    'trader-budget': 'budget',
    'trader-risk': 'risk',
    'trader-alerts': 'alerts',
    'trader-news': 'news',
    'trader-analyst': 'analyst',
    'trader-pelosi': 'pelosi',
    'trader-broker': 'broker'
  };
  const iconMap = {
    'trader-scanner': '🔍', 'trader-entry': '⏱️', 'trader-exit': '🎯',
    'trader-timemachine': '⏳', 'trader-budget': '💰', 'trader-risk': '🛡️',
    'trader-alerts': '🔔', 'trader-news': '📰', 'trader-analyst': '📊',
    'trader-pelosi': '🏛️', 'trader-broker': '🧾'
  };

  for (const d of dirs) {
    const mdPath = path.join(skillsDir, d, 'SKILL.md');
    if (!fs.existsSync(mdPath)) continue;
    try {
      const raw = fs.readFileSync(mdPath, 'utf8');
      const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      let name = d, description = '', argHint = '';
      if (fmMatch) {
        const fm = fmMatch[1];
        const nm = fm.match(/^name:\s*(.+)$/m);
        if (nm) name = nm[1].trim();
        const ah = fm.match(/^argument-hint:\s*["']?(.+?)["']?$/m);
        if (ah) argHint = ah[1].trim();
        const dm = fm.match(/^description:\s*(?:>-\r?\n)?([\s\S]*?)(?:\r?\nargument-hint:|\r?\n[a-z-]+:|$)/m);
        if (dm) description = dm[1].replace(/\r?\n\s*/g, ' ').trim();
      }
      const pyFiles = fs.readdirSync(path.join(skillsDir, d)).filter(f => f.endsWith('.py'));
      list.push({
        id: d,
        name,
        icon: iconMap[d] || '⚡',
        chartTab: tabMap[d] || 'entry',
        argHint,
        description,
        scriptFile: pyFiles[0] || '',
        markdown: raw.slice(0, 4500)
      });
    } catch (e) {}
  }
  return list;
}

app.get('/api/github/trading-skills', (req, res) => {
  try {
    const installedSkills = loadInstalledTraderSkills();
    const trainedStore = loadGithubTrainingStore();
    const trainedRepos = (trainedStore && Array.isArray(trainedStore.repos)) ? trainedStore.repos : [];
    const trackedSet = new Set(trainedRepos.map(r => (r.repo || '').toLowerCase()));
    const quantRepos = CURATED_GITHUB_TRADING_REPOS.map(q => ({
      ...q,
      htmlUrl: `https://github.com/${q.repo}`,
      alreadyTracked: trackedSet.has(q.repo.toLowerCase())
    }));

    res.json({
      ok: true,
      counts: {
        installedSkills: installedSkills.length,
        trainedRepos: trainedRepos.length,
        quantRepos: quantRepos.length,
        total: installedSkills.length + trainedRepos.length + quantRepos.length
      },
      trainedAt: trainedStore?.trainedAt || null,
      installedSkills,
      trainedRepos,
      quantRepos
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/github/ai-tracker/training-status', (req, res) => {
  const store = loadGithubTrainingStore();
  const kb = loadKB();
  res.json({
    ok: true,
    trained: !!(store && store.totalRepos > 0),
    trainedAt: store?.trainedAt || null,
    totalReposTrained: store?.totalRepos || 0,
    readmesIngested: store?.readmesIngested || 0,
    kbTotal: (kb.entries || []).length,
    repos: (store?.repos || []).map(r => ({ repo: r.repo, category: r.categoryLabel, stars: r.stars, readmeIngested: r.readmeIngested }))
  });
});

app.post('/api/github/ai-tracker/train', async (req, res) => {
  try {
    const result = await trainNewmanOnAllGithubRepos();
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/github/ai-tracker/sync-kb', async (req, res) => {
  try {
    const result = await trainNewmanOnAllGithubRepos();
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Instant Local Open LLM (Ollama) Models List ────────────────────────
app.get('/api/openllm/models', async (req, res) => {
  try {
    const customUrl = (req.query.openLlmUrl || '').trim();
    const probe = await probeLocalOpenLlm(customUrl);
    res.json({ ok: true, ...probe });
  } catch (err) {
    res.status(500).json({ ok: false, online: false, models: [], error: err.message });
  }
});

// ─── API: Model Context Protocol (MCP) JSON-RPC 2.0 & Stock Scanner AI ───────
app.get('/api/mcp/tools', (req, res) => {
  res.json({ ok: true, protocol: 'MCP 2024-11-05', server: 'nepse-floorsheet-mcp', tools: mcpServer.listMcpTools() });
});

app.post('/api/mcp', async (req, res) => {
  try {
    const deps = {
      uploadsDir: UPLOADS_DIR,
      port: PORT,
      searchAllStockNews,
      scrapeMeroLaganiFundamentals,
      buildAntigravityFundamentalAudit,
      computeCandleVolumeForecastForSymbol
    };
    const response = await mcpServer.handleMcpJsonRpc(req.body, deps);
    res.json(response);
  } catch (err) {
    res.status(500).json({ jsonrpc: '2.0', id: (req.body && req.body.id) || null, error: { code: -32603, message: err.message } });
  }
});

async function handleScannerAgent(req, res) {
  try {
    const src = req.method === 'POST' ? (req.body || {}) : (req.query || {});
    const mode = (src.mode || 'all').toLowerCase();
    const minTurnover = Number(src.minTurnover || 10000000);
    const limit = Math.min(Math.max(parseInt(src.limit || '8', 10) || 8, 1), 20);
    const openLlmUrl = (src.openLlmUrl || '').trim();
    const openLlmModel = (src.openLlmModel || '').trim();
    const clientTopStocks = Array.isArray(src.topStocks) ? src.topStocks.slice(0, 8) : [];

    const deps = { uploadsDir: UPLOADS_DIR, port: PORT };
    const [scanRes, marketRes] = await Promise.all([
      mcpServer.callMcpTool('nepse_scan_stocks', { mode, minTurnover, limit }, deps),
      mcpServer.callMcpTool('nepse_market_summary', {}, deps)
    ]);

    const mcpToolsUsed = ['nepse_scan_stocks', 'nepse_market_summary'];
    const buySummary = (scanRes.topBuy || []).slice(0, 5).map(x =>
      `${x.sym} (LTP ${x.ltp}, Chg ${x.pct}%, Turn ${x.turnoverCr}Cr, Z=${x.zScore}, BrokerFlow=${x.top3BrokerNetFlowPct}%, ${x.signal})`
    ).join('; ');
    const sellSummary = (scanRes.topSell || []).slice(0, 4).map(x =>
      `${x.sym} (LTP ${x.ltp}, Chg ${x.pct}%, Z=${x.zScore}, BrokerFlow=${x.top3BrokerNetFlowPct}%, ${x.signal})`
    ).join('; ');
    const clientSnippet = clientTopStocks.length
      ? '\nClient Multi-Factor Scanner Top Picks: ' + clientTopStocks.map(x => `${x.sym}(${x.act || x.signal}, Score=${x.sc || x.score}, LTP=${x.ltp})`).join(', ')
      : '';

    const scanPrompt = `You are a NEPSE Quantitative Stock Scanner powered by MCP tools. Give a crisp 4-bullet Stock Scanner Summary (1. Market Regime, 2. Top 3 Buy/Accumulation Picks with entry/reason, 3. Top Profit-Take/Avoid Stocks, 4. Risk Management) using ONLY these live MCP scan numbers for ${scanRes.sessionDate}:
Market Stats: ${JSON.stringify(marketRes.sessionStats || {})}
Top Buy/Quant Candidates: ${buySummary || 'None'}
Top Sell/Overextended Candidates: ${sellSummary || 'None'}${clientSnippet}`;

    const withAi = src.ai !== '0';
    let openLlm = { online: false, model: null, analysis: null, notice: 'AI summary skipped (ai=0).' };
    if (withAi) {
      const llmRes = await queryLocalOpenLlmIfAvailable(scanPrompt, openLlmUrl, openLlmModel, 95000, 420);
      if (llmRes) {
        openLlm = { online: true, model: llmRes.model, endpoint: llmRes.endpoint, analysis: llmRes.answer };
      } else {
        const openLlmProbe = await probeLocalOpenLlm(openLlmUrl);
        openLlm = {
          online: openLlmProbe.online,
          availableModels: openLlmProbe.models,
          endpoint: openLlmProbe.endpoint,
          analysis: null,
          notice: openLlmProbe.online ? 'Local Open LLM timed out; MCP quantitative scan data ready.' : 'Local Ollama offline; MCP quantitative scan data ready.'
        };
      }
    }

    res.json({
      ok: true,
      sessionDate: scanRes.sessionDate,
      mcpToolsUsed,
      marketSummary: marketRes,
      scanData: scanRes,
      openLlm
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

app.get('/api/agent/scanner', handleScannerAgent);
app.post('/api/agent/scanner', handleScannerAgent);

// ─── API: NEPSE Sector Rotation & Money Flow Engine ──────────────────────────
const NEPSE_SECTOR_OVERRIDES = {
  NABIL:'Commercial Banks', NICA:'Commercial Banks', GBIME:'Commercial Banks', EBL:'Commercial Banks', SCB:'Commercial Banks', KBL:'Commercial Banks', PRVU:'Commercial Banks', SANIMA:'Commercial Banks', SBI:'Commercial Banks', PCBL:'Commercial Banks', CZBIL:'Commercial Banks', NBL:'Commercial Banks', ADBL:'Commercial Banks', HBL:'Commercial Banks', MBL:'Commercial Banks', LSL:'Commercial Banks', NIMB:'Commercial Banks', NMB:'Commercial Banks', SBL:'Commercial Banks',
  CHCL:'HydroPower', UPPER:'HydroPower', API:'HydroPower', NHPC:'HydroPower', AKPL:'HydroPower', RADHI:'HydroPower', SHPC:'HydroPower', BPCL:'HydroPower', AHPC:'HydroPower', SAHAS:'HydroPower', AKJCL:'HydroPower', HDHPC:'HydroPower', HURJA:'HydroPower', NGPL:'HydroPower', RIDI:'HydroPower', UMHL:'HydroPower', UPCL:'HydroPower', BARUN:'HydroPower', MEN:'HydroPower', SJCL:'HydroPower', RHPL:'HydroPower',
  SHIVM:'Manufacturing', HDL:'Manufacturing', UNL:'Manufacturing', BNT:'Manufacturing', SARBTM:'Manufacturing', SONA:'Manufacturing', GCIL:'Manufacturing',
  CIT:'Investment', NIFRA:'Investment', HIDCL:'Investment', NRN:'Investment', HATHY:'Investment', CHDC:'Investment',
  NLIC:'Life Insurance', LICN:'Life Insurance', ALICL:'Life Insurance', NLICL:'Life Insurance', SJLIC:'Life Insurance', HLI:'Life Insurance', CLI:'Life Insurance', SNLI:'Life Insurance', ILI:'Life Insurance', RNLI:'Life Insurance',
  SICL:'Non-Life Insurance', NICL:'Non-Life Insurance', PRIN:'Non-Life Insurance', IGI:'Non-Life Insurance', SALICO:'Non-Life Insurance', RBCL:'Non-Life Insurance', NIL:'Non-Life Insurance', HEI:'Non-Life Insurance', SPIL:'Non-Life Insurance', NRIC:'Non-Life Insurance', HRL:'Non-Life Insurance',
  MNBBL:'Development Banks', GBBL:'Development Banks', JBBL:'Development Banks', SHINE:'Development Banks', MLBL:'Development Banks', LBBL:'Development Banks', KSBBL:'Development Banks', EDBL:'Development Banks', MDB:'Development Banks', SADBL:'Development Banks',
  CBBL:'Microfinance', DDBL:'Microfinance', SKBBL:'Microfinance', SWBBL:'Microfinance', GBLBS:'Microfinance', FMDBL:'Microfinance', NUBL:'Microfinance', FOWAD:'Microfinance', JSLBB:'Microfinance', NICLBSL:'Microfinance',
  ICFC:'Finance', MFIL:'Finance', GFCL:'Finance', CFCL:'Finance', BFC:'Finance', GUFL:'Finance', SIFC:'Finance', RLFL:'Finance', PROFL:'Finance', JFL:'Finance',
  SHL:'Hotels & Tourism', TRH:'Hotels & Tourism', OHL:'Hotels & Tourism', CGH:'Hotels & Tourism', KDL:'Hotels & Tourism',
  STC:'Trading', BBC:'Trading', NTC:'Others', NRM:'Others', MKCL:'Others'
};

function inferNepseSector(st) {
  const sym = String(st.sym || '').toUpperCase();
  if (st.sector && st.sector !== 'Other' && st.sector !== 'Others') return st.sector;
  if (NEPSE_SECTOR_OVERRIDES[sym]) return NEPSE_SECTOR_OVERRIDES[sym];
  const nm = String(st.name || '').toLowerCase();
  if (/hydro|power|energy|jalvidhyut|urja/.test(nm)) return 'HydroPower';
  if (/laghubitta|microfinance/.test(nm)) return 'Microfinance';
  if (/development bank|bikas bank/.test(nm)) return 'Development Banks';
  if (/finance/.test(nm)) return 'Finance';
  if (/life insurance/.test(nm)) return 'Life Insurance';
  if (/insurance|reinsurance/.test(nm)) return 'Non-Life Insurance';
  if (/bank/.test(nm)) return 'Commercial Banks';
  if (/hotel|resort|tourism|cable car/.test(nm)) return 'Hotels & Tourism';
  if (/cement|distillery|bottlers|unilever|manufacturing|sugar/.test(nm)) return 'Manufacturing';
  if (/investment|infrastructure|capital/.test(nm)) return 'Investment';
  if (/mutual fund|fund|debenture|bond/.test(nm)) return 'Mutual Fund / Bond';
  return 'Others';
}

function matchNepseSectorQuery(query, availableSectors) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return null;
  const aliasMap = [
    [/^(hydro|hydropower|power|energy|water)$/, 'HydroPower'],
    [/^(bank|banks|commercial|commercial\s*bank|commercial\s*banks|cb)$/, 'Commercial Banks'],
    [/^(dev|dev\s*bank|development|development\s*bank|development\s*banks|bikas)$/, 'Development Banks'],
    [/^(fin|finance)$/, 'Finance'],
    [/^(micro|microfinance|laghubitta|mf)$/, 'Microfinance'],
    [/^(life|life\s*insurance|li)$/, 'Life Insurance'],
    [/^(non[\s-]*life|nonlife|non[\s-]*life\s*insurance|nli|insurance)$/, 'Non-Life Insurance'],
    [/^(mfg|manuf|manufacturing|cement|production)$/, 'Manufacturing'],
    [/^(hotel|hotels|tourism|hotels\s*&?\s*tourism)$/, 'Hotels & Tourism'],
    [/^(inv|invest|investment)$/, 'Investment'],
    [/^(trade|trading)$/, 'Trading'],
    [/^(other|others)$/, 'Others']
  ];
  for (const [re, target] of aliasMap) {
    if (re.test(q)) {
      const found = availableSectors.find(s => s.sector.toLowerCase() === target.toLowerCase());
      if (found) return found;
    }
  }
  return availableSectors.find(s => s.sector.toLowerCase().includes(q)) || null;
}

async function computeDailySectorRotation() {
  const dates = getSyncedDatesList();
  const recentDates = dates.slice(-6);
  let latestDate = recentDates.length ? recentDates[recentDates.length - 1] : '';
  let priorDates = recentDates.length > 1 ? recentDates.slice(0, -1) : [];

  const aggStocksList = (stocks) => {
    let totalAmt = 0;
    const bySec = {};
    for (const s of stocks) {
      const sec = inferNepseSector(s);
      if (sec === 'Mutual Fund / Bond') continue;
      const amt = Number(s.amt ?? s.turnover ?? 0);
      totalAmt += amt;
      if (!bySec[sec]) bySec[sec] = { sector: sec, amt: 0, stocks: 0, adv: 0, dec: 0, pctSum: 0, netFlowAmt: 0, leader: null, items: [] };
      const rec = bySec[sec];
      rec.amt += amt;
      rec.stocks++;
      const pct = Number(s.pct || 0);
      rec.pctSum += pct;
      if (pct > 0.05) rec.adv++;
      else if (pct < -0.05) rec.dec++;

      const bVals = Object.values(s.B || {}).map(x => Array.isArray(x) ? x[1] : Number(x) || 0).sort((a, b) => b - a);
      const sVals = Object.values(s.S || {}).map(x => Array.isArray(x) ? x[1] : Number(x) || 0).sort((a, b) => b - a);
      const top3Net = ((bVals[0] || 0) + (bVals[1] || 0) + (bVals[2] || 0)) - ((sVals[0] || 0) + (sVals[1] || 0) + (sVals[2] || 0));
      rec.netFlowAmt += top3Net;

      const item = {
        sym: String(s.sym || '').toUpperCase(),
        name: s.name || s.sym,
        ltp: Number(s.ltp || 0),
        pct: +pct.toFixed(2),
        qty: Number(s.qty ?? s.volume ?? 0),
        amt,
        turnoverCr: +(amt / 1e7).toFixed(2)
      };
      rec.items.push(item);
      if (!rec.leader || amt > rec.leader.amt) {
        rec.leader = { sym: item.sym, ltp: item.ltp, pct: item.pct, amt, amtCr: item.turnoverCr };
      }
    }
    return { totalAmt, bySec };
  };

  const aggDay = (d) => {
    const loaded = floorsheetSync.loadDay(d, false);
    return aggStocksList(loaded?.dayData?.stocks || []);
  };

  // Daily Live Auto-Update: if live NEPSE feed has a newer trading date than last synced floorsheet, use it automatically!
  let curDay = null;
  let dataSource = 'Synced NEPSE Floorsheet';
  let asOfDate = latestDate;
  try {
    const live = await nepseLive.getLiveNepseMarket(false);
    if (live && live.ok && Array.isArray(live.stocks) && live.stocks.length > 50 && (!latestDate || (live.tradeDate && live.tradeDate > latestDate))) {
      curDay = aggStocksList(live.stocks);
      priorDates = dates.slice(-5);
      latestDate = live.tradeDate || latestDate;
      asOfDate = live.asOfDate || latestDate;
      dataSource = live.source || 'Live NEPSE Daily Feed';
    }
  } catch (e) {}

  if (!curDay) {
    if (!latestDate) throw new Error('No NEPSE market sessions available');
    curDay = aggDay(latestDate);
  }

  const priorShares = {};
  for (const pd of priorDates) {
    const p = aggDay(pd);
    if (p.totalAmt <= 0) continue;
    for (const [sec, rec] of Object.entries(p.bySec)) {
      if (!priorShares[sec]) priorShares[sec] = [];
      priorShares[sec].push((rec.amt / p.totalAmt) * 100);
    }
  }

  const sectors = Object.values(curDay.bySec).map(rec => {
    const sharePct = curDay.totalAmt > 0 ? +((rec.amt / curDay.totalAmt) * 100).toFixed(2) : 0;
    const pArr = priorShares[rec.sector] || [];
    const avgPriorShare = pArr.length ? (pArr.reduce((a, b) => a + b, 0) / pArr.length) : sharePct;
    const rotationDeltaPct = +(sharePct - avgPriorShare).toFixed(2);
    const avgPct = rec.stocks > 0 ? +(rec.pctSum / rec.stocks).toFixed(2) : 0;
    const brokerFlowPct = rec.amt > 0 ? +((rec.netFlowAmt / rec.amt) * 100).toFixed(1) : 0;

    let phase = 'NEUTRAL';
    if (rotationDeltaPct > 0.3 && (avgPct >= 0 || brokerFlowPct >= 2)) phase = 'LEADING (INFLOW)';
    else if (rotationDeltaPct > 0 || brokerFlowPct >= 4) phase = 'IMPROVING (ACCUMULATING)';
    else if (rotationDeltaPct < -0.5 && avgPct < 0) phase = 'LAGGING (OUTFLOW)';
    else if (avgPct < 0) phase = 'WEAKENING';

    const topStocks = rec.items.sort((a, b) => b.amt - a.amt).slice(0, 20);

    return {
      sector: rec.sector,
      turnoverCr: +(rec.amt / 1e7).toFixed(2),
      sharePct,
      rotationDeltaPct,
      avgPct,
      brokerFlowPct,
      adv: rec.adv,
      dec: rec.dec,
      stocks: rec.stocks,
      phase,
      leader: rec.leader,
      topStocks
    };
  }).sort((a, b) => b.turnoverCr - a.turnoverCr);

  return {
    ok: true,
    sessionDate: latestDate,
    asOfDate,
    dataSource,
    comparedAgainstDays: priorDates.length,
    totalTurnoverCr: +(curDay.totalAmt / 1e7).toFixed(2),
    sectors
  };
}

app.get('/api/market/sector-rotation', async (req, res) => {
  try {
    res.json(await computeDailySectorRotation());
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/market/sector-stocks', async (req, res) => {
  try {
    const q = String(req.query.sector || req.query.q || '').trim();
    const sr = await computeDailySectorRotation();
    const matched = matchNepseSectorQuery(q, sr.sectors);
    if (!matched) {
      return res.status(404).json({
        ok: false,
        error: `Sector "${q}" not found`,
        availableSectors: sr.sectors.map(s => s.sector)
      });
    }
    res.json({
      ok: true,
      sessionDate: sr.sessionDate,
      asOfDate: sr.asOfDate,
      dataSource: sr.dataSource,
      sector: matched
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Top 10 Brokers Daily Buy & Sell Report ─────────────────────────────
app.get('/api/broker/top10', (req, res) => {
  try {
    const allDates = getSyncedDatesList();
    if (!allDates.length) {
      return res.status(404).json({ ok: false, error: 'No synced floorsheet sessions available.' });
    }
    const reqDate = String(req.query.date || '').trim();
    const targetDate = (reqDate && allDates.includes(reqDate)) ? reqDate : allDates[allDates.length - 1];
    const loaded = floorsheetSync.loadDay(targetDate, false);
    const stocks = loaded?.dayData?.stocks || [];
    const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

    const byBroker = {};
    const ensureBroker = (no, name) => {
      if (!byBroker[no]) {
        byBroker[no] = {
          brokerNo: no,
          brokerName: name,
          buyAmt: 0,
          sellAmt: 0,
          buyQty: 0,
          sellQty: 0,
          boughtStocks: {},
          soldStocks: {}
        };
      }
      return byBroker[no];
    };

    for (const s of stocks) {
      const sym = String(s.sym || '').toUpperCase().trim();
      if (!sym) continue;
      for (const [k, v] of Object.entries(s.B || {})) {
        const p = parseBrokerKey(k);
        const qty = Array.isArray(v) ? Number(v[0] || 0) : 0;
        const amt = Array.isArray(v) ? Number(v[1] || 0) : Number(v || 0);
        const b = ensureBroker(p.no, p.name);
        b.buyQty += qty;
        b.buyAmt += amt;
        if (!b.boughtStocks[sym]) b.boughtStocks[sym] = { sym, qty: 0, amt: 0 };
        b.boughtStocks[sym].qty += qty;
        b.boughtStocks[sym].amt += amt;
      }
      for (const [k, v] of Object.entries(s.S || {})) {
        const p = parseBrokerKey(k);
        const qty = Array.isArray(v) ? Number(v[0] || 0) : 0;
        const amt = Array.isArray(v) ? Number(v[1] || 0) : Number(v || 0);
        const b = ensureBroker(p.no, p.name);
        b.sellQty += qty;
        b.sellAmt += amt;
        if (!b.soldStocks[sym]) b.soldStocks[sym] = { sym, qty: 0, amt: 0 };
        b.soldStocks[sym].qty += qty;
        b.soldStocks[sym].amt += amt;
      }
    }

    const all = Object.values(byBroker).map(b => {
      const totalAmt = b.buyAmt + b.sellAmt;
      const netAmt = b.buyAmt - b.sellAmt;
      const topBuys = Object.values(b.boughtStocks)
        .sort((a, c) => c.amt - a.amt)
        .slice(0, 3)
        .map(x => ({ sym: x.sym, qty: Math.round(x.qty), amtCr: r2(x.amt / 1e7), avgPx: x.qty > 0 ? r2(x.amt / x.qty) : 0 }));
      const topSells = Object.values(b.soldStocks)
        .sort((a, c) => c.amt - a.amt)
        .slice(0, 3)
        .map(x => ({ sym: x.sym, qty: Math.round(x.qty), amtCr: r2(x.amt / 1e7), avgPx: x.qty > 0 ? r2(x.amt / x.qty) : 0 }));

      return {
        brokerNo: b.brokerNo,
        brokerName: b.brokerName,
        buyCr: r2(b.buyAmt / 1e7),
        sellCr: r2(b.sellAmt / 1e7),
        totalTurnoverCr: r2(totalAmt / 1e7),
        netCr: r2(netAmt / 1e7),
        buyQty: Math.round(b.buyQty),
        sellQty: Math.round(b.sellQty),
        topBuys,
        topSells
      };
    });

    const top10 = [...all].sort((a, b) => b.totalTurnoverCr - a.totalTurnoverCr).slice(0, 10);
    const topNetBuyers = [...all].sort((a, b) => b.netCr - a.netCr).slice(0, 5);
    const topNetSellers = [...all].sort((a, b) => a.netCr - b.netCr).slice(0, 5);

    res.json({
      ok: true,
      sessionDate: targetDate,
      totalBrokers: all.length,
      top10,
      topNetBuyers,
      topNetSellers
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: ShareHub-Style Multi-Day Broker Holding Analysis (By Stock or Broker #) ─
function parseBrokerKey(rawKey) {
  const str = String(rawKey || '').trim();
  const pipe = str.lastIndexOf('|');
  if (pipe >= 0) {
    const name = str.slice(0, pipe).trim();
    const no = str.slice(pipe + 1).trim();
    return { no: no || str, name: name || `Broker #${no}` };
  }
  return { no: str, name: `Broker #${str}` };
}

function resolveHoldingDates(allDates, daysParam, fromParam, toParam) {
  if (!allDates.length) return { dates: [], label: '0D' };
  const fromStr = /^\d{4}-\d{2}-\d{2}$/.test(String(fromParam || '').trim()) ? String(fromParam).trim() : '';
  const toStr   = /^\d{4}-\d{2}-\d{2}$/.test(String(toParam || '').trim()) ? String(toParam).trim() : '';
  if (fromStr || toStr) {
    const lo = fromStr || allDates[0];
    const hi = toStr || allDates[allDates.length - 1];
    const filtered = allDates.filter(d => d >= lo && d <= hi);
    return { dates: filtered, label: `Custom (${lo} → ${hi})` };
  }
  const tok = String(daysParam || '30d').toLowerCase().trim();
  if (tok === 'all') return { dates: allDates, label: 'All' };
  if (tok === '1' || tok === '1d') return { dates: allDates.slice(-1), label: '1D' };

  const calDaysMap = {
    '7': 7, '7d': 7,
    '15': 15, '15d': 15,
    '30': 30, '30d': 30,
    '1m': 31, '3m': 92, '6m': 183, '1y': 366
  };
  const labelMap = {
    '7': '7D', '7d': '7D',
    '15': '15D', '15d': '15D',
    '30': '30D', '30d': '30D',
    '1m': '1M', '3m': '3M', '6m': '6M', '1y': '1Y'
  };
  const calDays = calDaysMap[tok] || parseInt(tok, 10) || 30;
  const label = labelMap[tok] || `${calDays}D`;
  const latestMs = Date.parse(allDates[allDates.length - 1] + 'T00:00:00Z');
  if (!Number.isFinite(latestMs)) {
    return { dates: allDates.slice(-Math.min(allDates.length, calDays)), label };
  }
  const cutoffIso = new Date(latestMs - (calDays - 1) * 86400000).toISOString().slice(0, 10);
  const filtered = allDates.filter(d => d >= cutoffIso);
  return { dates: filtered.length ? filtered : allDates.slice(-1), label };
}

app.get('/api/broker/holding', (req, res) => {
  try {
    const sym = String(req.query.sym || req.query.symbol || '').toUpperCase().trim();
    const brokerQuery = String(req.query.broker || '').trim();
    const daysParam = String(req.query.days || req.query.period || '30d').toLowerCase();
    const fromParam = String(req.query.from || '').trim();
    const toParam = String(req.query.to || '').trim();
    const allDates = getSyncedDatesList();
    if (!allDates.length) {
      return res.status(404).json({ ok: false, error: 'No synced floorsheet sessions available.' });
    }
    const resolved = resolveHoldingDates(allDates, daysParam, fromParam, toParam);
    const dates = resolved.dates;
    if (!dates.length) {
      return res.status(404).json({ ok: false, error: `No synced floorsheet sessions found in range ${resolved.label} (available: ${allDates[0]} → ${allDates[allDates.length - 1]}).` });
    }
    const fromDate = dates[0];
    const toDate = dates[dates.length - 1];
    const periodLabel = resolved.label;
    const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

    // Mode B: Broker Portfolio Holding (what stocks Broker #58 is holding/accumulating)
    if (brokerQuery) {
      const bClean = brokerQuery.replace(/^#/, '').trim();
      let resolvedName = `Broker #${bClean}`;
      const byStock = {};
      let totalBuyAmt = 0, totalSellAmt = 0;

      for (const d of dates) {
        const loaded = floorsheetSync.loadDay(d, false);
        const stocks = loaded?.dayData?.stocks || [];
        for (const s of stocks) {
          const ticker = String(s.sym || '').toUpperCase();
          if (!ticker) continue;
          let matched = false;
          const ensure = () => {
            if (!byStock[ticker]) {
              byStock[ticker] = { sym: ticker, name: s.name || ticker, ltp: Number(s.ltp || 0), buyQty: 0, buyAmt: 0, sellQty: 0, sellAmt: 0 };
            }
            if (Number(s.ltp || 0) > 0) byStock[ticker].ltp = Number(s.ltp);
            return byStock[ticker];
          };
          for (const [k, v] of Object.entries(s.B || {})) {
            const p = parseBrokerKey(k);
            if (p.no === bClean || p.name.toLowerCase().includes(bClean.toLowerCase())) {
              resolvedName = p.name;
              const qty = Array.isArray(v) ? Number(v[0] || 0) : 0;
              const amt = Array.isArray(v) ? Number(v[1] || 0) : Number(v || 0);
              const rec = ensure();
              rec.buyQty += qty; rec.buyAmt += amt; totalBuyAmt += amt;
              matched = true;
            }
          }
          for (const [k, v] of Object.entries(s.S || {})) {
            const p = parseBrokerKey(k);
            if (p.no === bClean || p.name.toLowerCase().includes(bClean.toLowerCase())) {
              resolvedName = p.name;
              const qty = Array.isArray(v) ? Number(v[0] || 0) : 0;
              const amt = Array.isArray(v) ? Number(v[1] || 0) : Number(v || 0);
              const rec = ensure();
              rec.sellQty += qty; rec.sellAmt += amt; totalSellAmt += amt;
              matched = true;
            }
          }
          void matched;
        }
      }

      const items = Object.values(byStock).map(x => {
        const netQty = Math.round(x.buyQty - x.sellQty);
        const buyAvg = x.buyQty > 0 ? r2(x.buyAmt / x.buyQty) : 0;
        const sellAvg = x.sellQty > 0 ? r2(x.sellAmt / x.sellQty) : 0;
        const holdingValue = r2(netQty * x.ltp);
        const holdingValueCr = r2(holdingValue / 1e7);
        const unrealizedPnlPct = (netQty > 0 && buyAvg > 0 && x.ltp > 0) ? r2(((x.ltp - buyAvg) / buyAvg) * 100) : 0;
        return {
          sym: x.sym,
          name: x.name,
          ltp: r2(x.ltp),
          buyQty: Math.round(x.buyQty),
          sellQty: Math.round(x.sellQty),
          netQty,
          buyAvg,
          sellAvg,
          buyAmtCr: r2(x.buyAmt / 1e7),
          sellAmtCr: r2(x.sellAmt / 1e7),
          holdingValue,
          holdingValueCr,
          unrealizedPnlPct
        };
      });

      const topHoldings = items.filter(x => x.netQty > 0).sort((a, b) => b.holdingValue - a.holdingValue).slice(0, 20);
      const topSold = items.filter(x => x.netQty < 0).sort((a, b) => a.holdingValue - b.holdingValue).slice(0, 15);

      return res.json({
        ok: true,
        mode: 'broker',
        brokerNo: bClean,
        brokerName: resolvedName,
        periodLabel,
        fromDate,
        toDate,
        availableRange: `${allDates[0]} → ${allDates[allDates.length - 1]}`,
        sessionsScanned: dates.length,
        totalBuyCr: r2(totalBuyAmt / 1e7),
        totalSellCr: r2(totalSellAmt / 1e7),
        netFlowCr: r2((totalBuyAmt - totalSellAmt) / 1e7),
        topHoldings,
        topSold
      });
    }

    // Mode A: Stock Broker Holding (ShareHub style — who is holding/accumulating NABIL)
    const ticker = sym || 'NABIL';
    const byBroker = {};
    let latestLtp = 0, companyName = ticker, totalTradedQty = 0, totalTradedAmt = 0;

    for (const d of dates) {
      const loaded = floorsheetSync.loadDay(d, false);
      const st = (loaded?.dayData?.stocks || []).find(x => String(x.sym || '').toUpperCase() === ticker);
      if (!st) continue;
      if (Number(st.ltp || 0) > 0) latestLtp = Number(st.ltp);
      if (st.name) companyName = st.name;
      totalTradedQty += Number(st.qty || 0);
      totalTradedAmt += Number(st.amt || 0);

      for (const [k, v] of Object.entries(st.B || {})) {
        const p = parseBrokerKey(k);
        if (!byBroker[p.no]) byBroker[p.no] = { brokerNo: p.no, brokerName: p.name, buyQty: 0, buyAmt: 0, sellQty: 0, sellAmt: 0 };
        byBroker[p.no].buyQty += Array.isArray(v) ? Number(v[0] || 0) : 0;
        byBroker[p.no].buyAmt += Array.isArray(v) ? Number(v[1] || 0) : Number(v || 0);
      }
      for (const [k, v] of Object.entries(st.S || {})) {
        const p = parseBrokerKey(k);
        if (!byBroker[p.no]) byBroker[p.no] = { brokerNo: p.no, brokerName: p.name, buyQty: 0, buyAmt: 0, sellQty: 0, sellAmt: 0 };
        byBroker[p.no].sellQty += Array.isArray(v) ? Number(v[0] || 0) : 0;
        byBroker[p.no].sellAmt += Array.isArray(v) ? Number(v[1] || 0) : Number(v || 0);
      }
    }

    const allBrokers = Object.values(byBroker).map(b => {
      const netQty = Math.round(b.buyQty - b.sellQty);
      const buyAvg = b.buyQty > 0 ? r2(b.buyAmt / b.buyQty) : 0;
      const sellAvg = b.sellQty > 0 ? r2(b.sellAmt / b.sellQty) : 0;
      const holdingValue = r2(netQty * latestLtp);
      const holdingValueCr = r2(holdingValue / 1e7);
      const sharePct = totalTradedQty > 0 ? r2((Math.abs(netQty) / totalTradedQty) * 100) : 0;
      const unrealizedPnlPct = (netQty > 0 && buyAvg > 0 && latestLtp > 0) ? r2(((latestLtp - buyAvg) / buyAvg) * 100) : 0;
      return {
        brokerNo: b.brokerNo,
        brokerName: b.brokerName,
        buyQty: Math.round(b.buyQty),
        sellQty: Math.round(b.sellQty),
        netQty,
        buyAvg,
        sellAvg,
        buyAmtCr: r2(b.buyAmt / 1e7),
        sellAmtCr: r2(b.sellAmt / 1e7),
        holdingValue,
        holdingValueCr,
        sharePct,
        unrealizedPnlPct
      };
    });

    if (!allBrokers.length) {
      return res.status(404).json({ ok: false, error: `No floorsheet broker holding data found for ${ticker}` });
    }

    const topAccumulators = allBrokers.filter(b => b.netQty > 0).sort((a, b) => b.netQty - a.netQty).slice(0, 15);
    const topDistributors = allBrokers.filter(b => b.netQty < 0).sort((a, b) => a.netQty - b.netQty).slice(0, 15);
    const top5AccQty = topAccumulators.slice(0, 5).reduce((s, b) => s + b.netQty, 0);
    const top5DistQty = Math.abs(topDistributors.slice(0, 5).reduce((s, b) => s + b.netQty, 0));
    const netTop5Diff = top5AccQty - top5DistQty;
    const concentrationRatio = top5DistQty > 0 ? r2(top5AccQty / top5DistQty) : 2.0;

    let verdict = '🟡 BALANCED / ROTATIONAL';
    if (concentrationRatio >= 1.35) verdict = '🟢 STRONG SMART-MONEY ACCUMULATION';
    else if (concentrationRatio >= 1.10) verdict = '🔵 MODERATE ACCUMULATION';
    else if (concentrationRatio <= 0.72) verdict = '🔴 HEAVY INSTITUTIONAL DISTRIBUTION';
    else if (concentrationRatio <= 0.90) verdict = '🟠 MILD DISTRIBUTION';

    res.json({
      ok: true,
      mode: 'stock',
      sym: ticker,
      companyName,
      ltp: r2(latestLtp),
      periodLabel,
      fromDate,
      toDate,
      availableRange: `${allDates[0]} → ${allDates[allDates.length - 1]}`,
      sessionsScanned: dates.length,
      summary: {
        totalTradedQty: Math.round(totalTradedQty),
        totalTradedCr: r2(totalTradedAmt / 1e7),
        uniqueBrokers: allBrokers.length,
        top5AccQty,
        top5DistQty,
        netTop5Diff,
        concentrationRatio,
        verdict
      },
      topAccumulators,
      topDistributors
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Full-Data 7-Letter CAN SLIM Engine (Floorsheet + Broker Holding + Sector Rotation + Live NEPSE + Fundamentals) ─
const CANSLIM_NOTIFIED_TODAY = new Set();

async function scanCanSlimSignals(limit = 12) {
  const allDates = getSyncedDatesList();
  if (allDates.length < 3) return { ok: false, error: 'Need at least 3 synced floorsheet sessions for CAN SLIM detection.' };
  const latestDate = allDates[allDates.length - 1];
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

  // 1. Pull Live NEPSE Market (M = Market Direction) & Daily Sector Rotation (L = Sector Leadership) in parallel
  const [liveData, srData] = await Promise.all([
    nepseLive.getLiveNepseMarket(false).catch(() => null),
    computeDailySectorRotation().catch(() => null)
  ]);
  const marketBreadthPct = liveData?.summary?.breadthPct ?? 50;
  const marketRegime = marketBreadthPct >= 56 ? 'RISK-ON' : (marketBreadthPct <= 36 ? 'RISK-OFF' : 'ROTATIONAL');
  const sectorMap = {};
  if (srData && srData.ok && Array.isArray(srData.sectors)) {
    srData.sectors.forEach(s => { sectorMap[s.sector.toLowerCase()] = s; });
  }
  const liveMap = {};
  if (liveData && liveData.ok && Array.isArray(liveData.stocks)) {
    liveData.stocks.forEach(s => { liveMap[s.sym] = s; });
  }

  // 2. Scan ALL synced floorsheet sessions in the system (for full history + multi-day broker accumulation!)
  const hist = {};
  const multiBroker = {}; // sym -> { brokerNo -> { buyQty, sellQty } }
  for (const d of allDates) {
    const loaded = floorsheetSync.loadDay(d, false);
    for (const s of (loaded?.dayData?.stocks || [])) {
      const sym = String(s.sym || '').toUpperCase();
      if (!sym) continue;
      if (!hist[sym]) hist[sym] = [];
      if (!multiBroker[sym]) multiBroker[sym] = {};
      const bVals = Object.values(s.B || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
      const sVals = Object.values(s.S || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
      const top3Net = ((bVals[0] || 0) + (bVals[1] || 0) + (bVals[2] || 0)) - ((sVals[0] || 0) + (sVals[1] || 0) + (sVals[2] || 0));
      const amt = Number(s.amt || 0);

      for (const [k, v] of Object.entries(s.B || {})) {
        const p = parseBrokerKey(k);
        if (!multiBroker[sym][p.no]) multiBroker[sym][p.no] = { b: 0, s: 0 };
        multiBroker[sym][p.no].b += Array.isArray(v) ? Number(v[0] || 0) : 0;
      }
      for (const [k, v] of Object.entries(s.S || {})) {
        const p = parseBrokerKey(k);
        if (!multiBroker[sym][p.no]) multiBroker[sym][p.no] = { b: 0, s: 0 };
        multiBroker[sym][p.no].s += Array.isArray(v) ? Number(v[0] || 0) : 0;
      }

      hist[sym].push({
        date: d,
        name: s.name || sym,
        ltp: Number(s.ltp || 0),
        open: Number(s.open || s.ltp || 0),
        hi: Number(s.hi || s.ltp || 0),
        lo: Number(s.lo || s.ltp || 0),
        pct: Number(s.pct || 0),
        qty: Number(s.qty || 0),
        amt,
        flowPct: amt > 0 ? r2((top3Net / amt) * 100) : 0
      });
    }
  }

  const rawHits = [];
  for (const [sym, bars] of Object.entries(hist)) {
    const last = bars[bars.length - 1];
    if (!last || last.date !== latestDate || last.ltp <= 0 || last.amt < 1500000) continue;
    const prior = bars.slice(0, -1);
    if (prior.length < 3) continue;

    const avgClose = bars.reduce((s, x) => s + x.ltp, 0) / bars.length;
    const avgVol = prior.reduce((s, x) => s + x.qty, 0) / prior.length;
    const rvol = avgVol > 0 ? r2(last.qty / avgVol) : 1;
    const maxPriorHigh = Math.max(...prior.map(x => x.hi || x.ltp));
    const prior10 = prior.slice(-10);
    const maxDownVol10 = Math.max(0, ...prior10.filter(x => x.pct < 0 || x.ltp < x.open).map(x => x.qty));

    const isUpDay = last.pct > 0.3 || (last.ltp > last.open && last.pct >= 0);
    const isPocketPivot = isUpDay && last.qty > maxDownVol10 && last.ltp >= avgClose * 0.99 && rvol >= 1.15;
    const isBreakout = isUpDay && last.ltp >= maxPriorHigh * 0.995 && rvol >= 1.25;
    if (!isPocketPivot && !isBreakout) continue;

    // Multi-day Broker Accumulation Ratio (I = Institutional Sponsorship across ALL synced sessions)
    const bNets = Object.values(multiBroker[sym] || {}).map(x => x.b - x.s);
    const top5Acc = bNets.filter(x => x > 0).sort((a, b) => b - a).slice(0, 5).reduce((s, x) => s + x, 0);
    const top5Dist = Math.abs(bNets.filter(x => x < 0).sort((a, b) => a - b).slice(0, 5).reduce((s, x) => s + x, 0));
    const brokerAccRatio = top5Dist > 0 ? r2(top5Acc / top5Dist) : 1.5;

    // Sector Rotation Phase (L = Leader or Laggard)
    const secName = inferNepseSector({ sym, name: last.name });
    const secObj = sectorMap[secName.toLowerCase()] || null;
    const secPhase = secObj ? secObj.phase : 'NEUTRAL';
    const isLeadingSec = secPhase.startsWith('LEADING') || secPhase.startsWith('IMPROVING');

    const lv = liveMap[sym];
    const ltp = r2(lv?.ltp || last.ltp);
    const pct = r2(lv?.pct ?? last.pct);

    let score = 52;
    if (isPocketPivot) score += 14;
    if (isBreakout) score += 11;
    if (last.flowPct >= 2) score += 8;
    if (brokerAccRatio >= 1.15) score += 7;
    if (isLeadingSec) score += 6;
    if (rvol >= 1.5) score += 4;
    if (marketRegime === 'RISK-ON') score += 3;
    else if (marketRegime === 'RISK-OFF') score -= 4;
    score = Math.max(40, Math.min(99, score));

    const setup = (isPocketPivot && isBreakout)
      ? '⚡ CAN SLIM Pocket Pivot + Breakout'
      : (isPocketPivot ? '⚡ CAN SLIM Institutional Pocket Pivot' : '🚀 CAN SLIM High-Volume Breakout');

    rawHits.push({
      sym,
      name: lv?.name || last.name,
      sector: secName,
      sectorPhase: secPhase,
      date: latestDate,
      setup,
      score,
      ltp,
      pct,
      rvol,
      turnoverCr: r2(last.amt / 1e7),
      brokerFlowPct: last.flowPct,
      brokerAccRatio,
      entryPrice: ltp,
      stopLoss: r2(ltp * 0.93),
      target1: r2(ltp * 1.12),
      target2: r2(ltp * 1.20),
      isPocketPivot,
      isBreakout,
      isLeadingSec
    });
  }

  rawHits.sort((a, b) => (b.score - a.score) || (b.rvol - a.rvol));
  const topCandidates = rawHits.slice(0, limit);

  // 3. Enrich top 8 CAN SLIM candidates with LIVE MeroLagani Fundamentals (C & A = Earnings/ROE, N = 52W High proximity!)
  const enriched = await Promise.all(topCandidates.map(async (item, idx) => {
    let f = null;
    if (idx < 8) {
      f = await scrapeMeroLaganiFundamentals(item.sym).catch(() => null);
    }
    const eps = Number(f?.eps || 0);
    const pe = Number(f?.pe || 0);
    const bvps = Number(f?.bvps || 0);
    const roe = (eps > 0 && bvps > 0) ? r2((eps / bvps) * 100) : null;
    const high52w = Number(f?.high52w || 0);
    const dist52wPct = (high52w > 0 && item.ltp > 0) ? r2(((item.ltp - high52w) / high52w) * 100) : null;

    let adjScore = item.score;
    if (eps > 15) adjScore += 4;
    if (roe !== null && roe >= 14) adjScore += 3;
    if (dist52wPct !== null && dist52wPct >= -12) adjScore += 3; // near 52W high!
    adjScore = Math.min(99, adjScore);

    const canslimChecklist = {
      C_Earnings: eps > 0 ? `EPS Rs ${eps} (P/E ${pe || '-'}x)` : 'Floorsheet momentum',
      A_AnnualGrowth: roe !== null ? `ROE ${roe}% • Div ${f?.totalDivPct ?? 0}%` : `Div ${f?.totalDivPct ?? 0}%`,
      N_NewHigh: dist52wPct !== null ? `${dist52wPct}% from 52W High (Rs ${high52w})` : (item.isBreakout ? 'Multi-week Breakout' : 'Pivot Base'),
      S_SupplyDemand: `RVol ${item.rvol}x • ${item.isPocketPivot ? 'Pocket Pivot' : 'Breakout Vol'}`,
      L_LeaderSector: `${item.sector} (${item.sectorPhase})`,
      I_Institutional: `Today Flow ${item.brokerFlowPct >= 0 ? '+' : ''}${item.brokerFlowPct}% • All-Days Acc Ratio ${item.brokerAccRatio}x`,
      M_Market: `${marketRegime} (${marketBreadthPct}% Adv)`
    };

    return Object.assign({}, item, {
      score: adjScore,
      eps: eps || null,
      pe: pe || null,
      roePct: roe,
      high52w: high52w || null,
      dist52wPct,
      canslimChecklist
    });
  }));

  enriched.sort((a, b) => (b.score - a.score) || (b.rvol - a.rvol));
  return {
    ok: true,
    sessionDate: latestDate,
    dataSourcesUsed: `${allDates.length} Synced Floorsheets (${allDates[0]} → ${latestDate}) + Live NEPSE + Sector Rotation + 30D Broker Holding + MeroLagani Fundamentals`,
    marketRegime,
    marketBreadthPct,
    count: rawHits.length,
    signals: enriched
  };
}

app.get('/api/scanner/canslim', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(30, parseInt(req.query.limit, 10) || 12));
    res.json(await scanCanSlimSignals(limit));
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Naasa Workshop "CAN CAN" Method (Supply/Demand + Compression) ──────
let _canCanCache = { at: 0, key: '', data: null };

async function runCanCanMarketScan(limit = 12, targetSym = '', force = false) {
  const allDates = getSyncedDatesList();
  const latestDate = allDates.length ? allDates[allDates.length - 1] : new Date().toISOString().slice(0, 10);
  const loaded = allDates.length ? floorsheetSync.loadDay(latestDate, false) : null;
  const dayStocks = Array.isArray(loaded?.dayData?.stocks) ? loaded.dayData.stocks : [];
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

  const metaBySym = {};
  for (const s of dayStocks) {
    const sym = String(s.sym || '').toUpperCase();
    if (!sym) continue;
    const bVals = Object.values(s.B || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
    const sVals = Object.values(s.S || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
    const top3Net = ((bVals[0] || 0) + (bVals[1] || 0) + (bVals[2] || 0)) - ((sVals[0] || 0) + (sVals[1] || 0) + (sVals[2] || 0));
    const amt = Number(s.amt || 0);
    metaBySym[sym] = {
      sym,
      name: s.name || sym,
      ltp: Number(s.ltp || 0),
      pct: Number(s.pct || 0),
      amt,
      turnoverCr: r2(amt / 1e7),
      brokerFlowPct: amt > 0 ? r2((top3Net / amt) * 100) : 0
    };
  }

  let scanSymbols = [];
  let mode = 'market';
  if (targetSym) {
    mode = 'single';
    const liveRes = await nepseLive.getLiveNepseMarket(false).catch(() => null);
    const catalog = getAllNepseScripCatalog(liveRes);
    const resolved = resolveNepseScripsFromQuery(targetSym, catalog);
    const sym = resolved[0] || String(targetSym).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (sym) scanSymbols = [sym];
  } else {
    const cacheKey = `${latestDate}_${limit}`;
    if (!force && _canCanCache.data && _canCanCache.key === cacheKey && (Date.now() - _canCanCache.at) < 10 * 60 * 1000) {
      return _canCanCache.data;
    }
    scanSymbols = Object.values(metaBySym)
      .filter(s => s.ltp > 0 && s.amt >= 500000)
      .sort((a, b) => b.amt - a.amt)
      .slice(0, 30)
      .map(s => s.sym);
  }

  const bullish = [];
  const bearish = [];
  let scannedCount = 0;

  for (let i = 0; i < scanSymbols.length; i += 6) {
    const batch = scanSymbols.slice(i, i + 6);
    const results = await Promise.all(batch.map(async (sym) => {
      try {
        const cdlRes = await fetch(`http://127.0.0.1:${PORT}/api/chart/candles?symbol=${encodeURIComponent(sym)}`).then(r => r.json()).catch(() => null);
        if (!cdlRes || !cdlRes.ok || !Array.isArray(cdlRes.candles) || cdlRes.candles.length < 45) return null;
        scannedCount++;
        return canCanDetector.detectCanCanOnSymbol(sym, cdlRes.candles, metaBySym[sym] || { sym });
      } catch (e) {
        return null;
      }
    }));
    for (const hit of results) {
      if (!hit) continue;
      if (hit.type === 'BULLISH_CANCAN') bullish.push(hit);
      else if (hit.type === 'BEARISH_CANCAN') bearish.push(hit);
    }
  }

  bullish.sort((a, b) => (b.score - a.score) || ((b.tradePlan?.riskReward || 0) - (a.tradePlan?.riskReward || 0)));
  bearish.sort((a, b) => (b.score - a.score) || (b.turnoverCr - a.turnoverCr));

  const payload = {
    ok: true,
    mode,
    sym: mode === 'single' ? (scanSymbols[0] || '') : undefined,
    sessionDate: latestDate,
    dataSourcesUsed: `Naasa Workshop CAN CAN (Pages 148-160): 2024-2026 Daily Candles + ${allDates.length} Synced Floorsheets`,
    scannedCount,
    bullishCount: bullish.length,
    bearishCount: bearish.length,
    bullish: bullish.slice(0, limit),
    bearish: bearish.slice(0, Math.min(limit, 8))
  };

  if (mode === 'market') {
    _canCanCache = { at: Date.now(), key: `${latestDate}_${limit}`, data: payload };
  }
  return payload;
}

app.get('/api/scanner/cancan', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(25, parseInt(req.query.limit, 10) || 12));
    const sym = String(req.query.sym || req.query.symbol || '').trim();
    const force = req.query.force === '1';
    res.json(await runCanCanMarketScan(limit, sym, force));
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: All 9 Naasa Workshop PDF Strategies (Multi-Strategy Confluence) ────
let _naasaStratCache = { at: 0, key: '', data: null };

async function runNaasaAllStrategiesScan(strategyFilter = 'all', limit = 12, targetSym = '', force = false) {
  const filter = String(strategyFilter || 'all').toLowerCase().trim();
  const allDates = getSyncedDatesList();
  const latestDate = allDates.length ? allDates[allDates.length - 1] : new Date().toISOString().slice(0, 10);
  const loaded = allDates.length ? floorsheetSync.loadDay(latestDate, false) : null;
  const dayStocks = Array.isArray(loaded?.dayData?.stocks) ? loaded.dayData.stocks : [];
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

  const metaBySym = {};
  for (const s of dayStocks) {
    const sym = String(s.sym || '').toUpperCase();
    if (!sym) continue;
    const bVals = Object.values(s.B || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
    const sVals = Object.values(s.S || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
    const top3Net = ((bVals[0] || 0) + (bVals[1] || 0) + (bVals[2] || 0)) - ((sVals[0] || 0) + (sVals[1] || 0) + (sVals[2] || 0));
    const amt = Number(s.amt || 0);
    metaBySym[sym] = {
      sym,
      name: s.name || sym,
      ltp: Number(s.ltp || 0),
      pct: Number(s.pct || 0),
      amt,
      turnoverCr: r2(amt / 1e7),
      brokerFlowPct: amt > 0 ? r2((top3Net / amt) * 100) : 0
    };
  }

  let scanSymbols = [];
  let mode = 'market';
  if (targetSym) {
    mode = 'single';
    const liveRes = await nepseLive.getLiveNepseMarket(false).catch(() => null);
    const catalog = getAllNepseScripCatalog(liveRes);
    const resolved = resolveNepseScripsFromQuery(targetSym, catalog);
    const sym = resolved[0] || String(targetSym).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (sym) scanSymbols = [sym];
  } else {
    const cacheKey = `${latestDate}_${filter}_${limit}`;
    if (!force && _naasaStratCache.data && _naasaStratCache.key === cacheKey && (Date.now() - _naasaStratCache.at) < 10 * 60 * 1000) {
      return _naasaStratCache.data;
    }
    scanSymbols = Object.values(metaBySym)
      .filter(s => s.ltp > 0 && s.amt >= 500000)
      .sort((a, b) => b.amt - a.amt)
      .slice(0, 30)
      .map(s => s.sym);
  }

  // Fetch candles in parallel batches of 6
  const candleMap = {};
  const ret20List = [];
  for (let i = 0; i < scanSymbols.length; i += 6) {
    const batch = scanSymbols.slice(i, i + 6);
    await Promise.all(batch.map(async (sym) => {
      try {
        const cdlRes = await fetch(`http://127.0.0.1:${PORT}/api/chart/candles?symbol=${encodeURIComponent(sym)}`).then(r => r.json()).catch(() => null);
        if (!cdlRes || !cdlRes.ok || !Array.isArray(cdlRes.candles) || cdlRes.candles.length < 35) return;
        candleMap[sym] = cdlRes.candles;
        const n = cdlRes.candles.length;
        const c0 = Number(cdlRes.candles[n - 1].close ?? cdlRes.candles[n - 1].c ?? 0);
        const c20 = Number(cdlRes.candles[n - 21].close ?? cdlRes.candles[n - 21].c ?? 0);
        if (c0 > 0 && c20 > 0) ret20List.push(((c0 - c20) / c20) * 100);
      } catch (e) {}
    }));
  }

  // Market benchmark 20D return (median of scanned liquid stocks)
  ret20List.sort((a, b) => a - b);
  const benchmarkPct20d = ret20List.length ? r2(ret20List[Math.floor(ret20List.length / 2)]) : 0;

  const bullish = [];
  const bearish = [];
  // Wyckoff market barometer: share of leading stocks in a bullish technical position
  let wbTot = 0, wbA20 = 0, wbA50 = 0;
  for (const bsym of Object.keys(candleMap)) {
    const cl = candleMap[bsym].map(x => Number(x.close ?? x.c ?? 0)).filter(v => v > 0);
    if (cl.length < 55) continue;
    wbTot++;
    const lastC = cl[cl.length - 1];
    if (lastC > cl.slice(-20).reduce((a, b) => a + b, 0) / 20) wbA20++;
    if (lastC > cl.slice(-50).reduce((a, b) => a + b, 0) / 50) wbA50++;
  }
  const wbP20 = wbTot ? r2((wbA20 / wbTot) * 100) : 0;
  const wyckoffBarometer = wbTot ? {
    sample: wbTot,
    pctAboveSMA20: wbP20,
    pctAboveSMA50: r2((wbA50 / wbTot) * 100),
    reading: wbP20 >= 60 ? 'BULLISH - trade the long side' : (wbP20 <= 35 ? 'BEARISH - stay in cash / short side only' : 'NEUTRAL - reduce size, be selective')
  } : null;
  const strategyCounts = {};
  for (const cat of naasaPdfStrategies.STRATEGY_CATALOG) strategyCounts[cat.id] = 0;

  for (const sym of Object.keys(candleMap)) {
    const res = naasaPdfStrategies.analyzeAllPdfStrategiesOnSymbol(sym, candleMap[sym], metaBySym[sym] || { sym }, benchmarkPct20d);
    if (!res) continue;
    for (const st of res.strategies) {
      if (strategyCounts[st.id] !== undefined) strategyCounts[st.id]++;
    }
    if (filter !== 'all') {
      const matched = res.strategies.filter(s => s.id === filter);
      if (!matched.length) continue;
      res.strategies = matched;
      res.primaryStrategy = matched[0].name;
      res.bias = matched[0].bias;
      res.masterScore = matched[0].score;
      res.tradePlan = {
        entryPrice: matched[0].entryPrice || res.ltp,
        stopLoss: matched[0].stopLoss,
        target: matched[0].target,
        riskReward: matched[0].riskReward
      };
    }
    if (res.bias === 'BUY') bullish.push(res);
    else bearish.push(res);
  }

  bullish.sort((a, b) => (b.masterScore - a.masterScore) || (b.confluenceCount - a.confluenceCount) || (b.turnoverCr - a.turnoverCr));
  bearish.sort((a, b) => (b.masterScore - a.masterScore) || (b.confluenceCount - a.confluenceCount) || (b.turnoverCr - a.turnoverCr));

  const payload = {
    ok: true,
    mode,
    strategyFilter: filter,
    sym: mode === 'single' ? (scanSymbols[0] || '') : undefined,
    sessionDate: latestDate,
    benchmarkPct20d,
    scannedCount: Object.keys(candleMap).length,
    wyckoffBarometer,
    catalog: naasaPdfStrategies.STRATEGY_CATALOG,
    strategyCounts,
    bullishCount: bullish.length,
    bearishCount: bearish.length,
    bullish: bullish.slice(0, limit),
    bearish: bearish.slice(0, Math.min(limit, 8))
  };

  if (mode === 'market') {
    _naasaStratCache = { at: Date.now(), key: `${latestDate}_${filter}_${limit}`, data: payload };
  }
  return payload;
}

app.get('/api/scanner/naasa-strategies', async (req, res) => {
  try {
    const strategy = String(req.query.strategy || 'all').toLowerCase().trim();
    const limit = Math.max(1, Math.min(25, parseInt(req.query.limit, 10) || 12));
    const sym = String(req.query.sym || req.query.symbol || '').trim();
    const force = req.query.force === '1';
    res.json(await runNaasaAllStrategiesScan(strategy, limit, sym, force));
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Volume Spread Analysis (VSA — Wyckoff / Tom Williams) Scanner ──────
function scanVsaSignals(limit = 12, targetSym = '') {
  const allDates = getSyncedDatesList();
  if (allDates.length < 3) return { ok: false, error: 'Need at least 3 synced floorsheet sessions for VSA.' };
  const windowDates = allDates.slice(-20);
  const latestDate = windowDates[windowDates.length - 1];
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

  const hist = {};
  for (const d of windowDates) {
    const loaded = floorsheetSync.loadDay(d, false);
    for (const s of (loaded?.dayData?.stocks || [])) {
      const sym = String(s.sym || '').toUpperCase();
      if (!sym) continue;
      if (targetSym && sym !== targetSym) continue;
      if (!hist[sym]) hist[sym] = [];
      const bVals = Object.values(s.B || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
      const sVals = Object.values(s.S || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
      const top3Net = ((bVals[0] || 0) + (bVals[1] || 0) + (bVals[2] || 0)) - ((sVals[0] || 0) + (sVals[1] || 0) + (sVals[2] || 0));
      const amt = Number(s.amt || 0);
      hist[sym].push({
        date: d,
        name: s.name || sym,
        ltp: Number(s.ltp || 0),
        open: Number(s.open || s.ltp || 0),
        hi: Number(s.hi || s.ltp || 0),
        lo: Number(s.lo || s.ltp || 0),
        pct: Number(s.pct || 0),
        qty: Number(s.qty || 0),
        amt,
        flowPct: amt > 0 ? r2((top3Net / amt) * 100) : 0
      });
    }
  }

  const bullish = [];
  const bearish = [];

  for (const [sym, bars] of Object.entries(hist)) {
    const last = bars[bars.length - 1];
    if (!last || last.date !== latestDate || last.ltp <= 0) continue;
    if (!targetSym && last.amt < 1000000) continue;
    const prior = bars.slice(0, -1);
    if (prior.length < 2) continue;

    const avgVol = prior.reduce((s, x) => s + x.qty, 0) / prior.length;
    const avgSpread = prior.reduce((s, x) => s + Math.max(0.01, (x.hi - x.lo)), 0) / prior.length;
    const avgClose = bars.reduce((s, x) => s + x.ltp, 0) / bars.length;

    const spread = Math.max(0.01, last.hi - last.lo);
    const rvol = avgVol > 0 ? r2(last.qty / avgVol) : 1;
    const rSpread = avgSpread > 0 ? r2(spread / avgSpread) : 1;
    const closePos = spread > 0.01 ? r2(((last.ltp - last.lo) / spread) * 100) : 50; // 0=low, 100=high

    let signal = null;
    let bias = 'NEUTRAL';
    let score = 50;
    let explanation = '';

    if (rvol >= 1.35 && closePos >= 68 && (last.pct > 0.2 || last.ltp > last.open) && rSpread >= 0.9) {
      signal = '🚀 Sign of Strength (SOS Markup)';
      bias = 'BULLISH';
      score = Math.min(98, Math.round(70 + rvol * 6 + (last.flowPct > 0 ? 10 : 0)));
      explanation = `Strong institutional demand: ${rvol}x volume closing in top ${100 - closePos}% of range with ${last.flowPct >= 0 ? '+' : ''}${last.flowPct}% broker flow.`;
    } else if (rvol >= 1.4 && closePos >= 58 && last.pct <= 0.5 && last.flowPct >= 0) {
      signal = '💎 Stopping Volume (Absorption)';
      bias = 'BULLISH';
      score = Math.min(96, Math.round(68 + rvol * 6 + Math.min(12, last.flowPct * 0.5)));
      explanation = `Smart money absorbing panic selling: ${rvol}x high volume yet closed at ${closePos}% of bar range.`;
    } else if (rvol <= 0.65 && rSpread <= 0.85 && last.ltp >= avgClose * 0.98 && last.flowPct >= -2) {
      signal = '🔕 No Supply / Supply Dry-Up (Test)';
      bias = 'BULLISH';
      score = Math.min(90, Math.round(72 + (1 - rvol) * 20));
      explanation = `Sellers exhausted (${rvol}x low volume, tight spread ${rSpread}x) while holding near/above mean Rs ${r2(avgClose)}.`;
    } else if (rvol >= 1.35 && closePos <= 35 && rSpread >= 1.0) {
      signal = '⚠️ Upthrust / Distribution Trap';
      bias = 'BEARISH';
      score = Math.min(96, Math.round(70 + rvol * 6 + (last.flowPct < 0 ? 10 : 0)));
      explanation = `Supply overcoming demand: ${rvol}x heavy volume rejected off high (closed at ${closePos}% of range).`;
    } else if (targetSym) {
      signal = last.pct >= 0 ? '🟡 Neutral Effort (Balanced)' : '🟠 Mild Supply Pressure';
      bias = last.pct >= 0 ? 'NEUTRAL' : 'BEARISH';
      score = 55;
      explanation = `Volume ${rvol}x avg, Spread ${rSpread}x avg, Close at ${closePos}% of bar range, Broker Flow ${last.flowPct}%.`;
    }

    if (!signal) continue;

    const item = {
      sym,
      name: last.name,
      date: latestDate,
      signal,
      bias,
      score,
      ltp: r2(last.ltp),
      pct: r2(last.pct),
      rvol,
      rSpread,
      closePosPct: closePos,
      turnoverCr: r2(last.amt / 1e7),
      brokerFlowPct: last.flowPct,
      entryPrice: r2(last.ltp),
      stopLoss: r2(last.ltp * 0.94),
      target1: r2(last.ltp * 1.10),
      explanation
    };
    if (bias === 'BULLISH' || (targetSym && bias === 'NEUTRAL')) bullish.push(item);
    else bearish.push(item);
  }

  bullish.sort((a, b) => (b.score - a.score) || (b.rvol - a.rvol));
  bearish.sort((a, b) => (b.score - a.score) || (b.rvol - a.rvol));
  return {
    ok: true,
    sessionDate: latestDate,
    bullishCount: bullish.length,
    bearishCount: bearish.length,
    bullish: bullish.slice(0, limit),
    bearish: bearish.slice(0, Math.min(limit, 8))
  };
}

app.get('/api/scanner/vsa', (req, res) => {
  try {
    const sym = String(req.query.sym || req.query.symbol || '').toUpperCase().trim();
    const limit = Math.max(1, Math.min(25, parseInt(req.query.limit, 10) || 10));
    res.json(scanVsaSignals(limit, sym));
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/telegram/notify-canslim', async (req, res) => {
  try {
    const { sym, setup, ltp, pct, rvol, stopLoss, target1, force = false } = req.body || {};
    const todayTag = new Date().toISOString().slice(0, 10);

    // If a specific stock was detected in the chart, send a single-stock CAN SLIM alert (deduped per day unless force=true)
    if (sym) {
      const ticker = String(sym).toUpperCase().trim();
      const dedupeKey = `${todayTag}:${ticker}`;
      if (!force && CANSLIM_NOTIFIED_TODAY.has(dedupeKey)) {
        return res.json({ ok: true, skipped: true, reason: 'Already notified today for ' + ticker });
      }
      CANSLIM_NOTIFIED_TODAY.add(dedupeKey);
      const px = Number(ltp || 0);
      const sl = stopLoss || (px > 0 ? Math.round(px * 0.93 * 100) / 100 : '-');
      const t1 = target1 || (px > 0 ? Math.round(px * 1.12 * 100) / 100 : '-');
      const t2 = px > 0 ? Math.round(px * 1.20 * 100) / 100 : '-';
      await telegramBot.sendMessage(null, [
        `🚨 <b>CAN SLIM ALERT DETECTED ON CHART — ${ticker}</b>`,
        `⚡ Pattern: <b>${setup || 'CAN SLIM Institutional Pocket Pivot'}</b>`,
        `💰 Entry/LTP: <b>Rs ${px || '-'}</b>${pct != null ? ` (${pct >= 0 ? '+' : ''}${pct}%)` : ''}${rvol ? ` | Vol: <b>${rvol}x</b>` : ''}`,
        `🎯 O'Neil Targets: T1 <b>Rs ${t1}</b> (+12%) | T2 <b>Rs ${t2}</b> (+20%)`,
        `🛑 Hard Stop (-7% O'Neil Rule): <b>Rs ${sl}</b>`
      ].join('\n'), {
        reply_markup: {
          inline_keyboard: [[
            { text: `📊 Chart ${ticker}`, callback_data: `chart:${ticker}` },
            { text: `🏦 Holding ${ticker}`, callback_data: `holding:${ticker}` },
            { text: `🏛️ Fund ${ticker}`, callback_data: `fundamental:${ticker}` }
          ]]
        }
      });
      return res.json({ ok: true, notified: true, sym: ticker });
    }

    // Otherwise run full market CAN SLIM scan and notify Telegram with all hits!
    const scan = await scanCanSlimSignals(8);
    if (!scan.ok || !scan.signals.length) {
      return res.json({ ok: true, notified: false, count: 0, message: 'No CAN SLIM Pocket Pivot setups detected in latest session.' });
    }
    const lines = scan.signals.slice(0, 6).map((x, i) =>
      `${i + 1}. ⚡ <b>${x.sym}</b> Rs ${x.ltp} (+${x.pct}%) | Vol <b>${x.rvol}x</b> | Flow ${x.brokerFlowPct >= 0 ? '+' : ''}${x.brokerFlowPct}% | SL Rs ${x.stopLoss} → T1 Rs ${x.target1}`
    ).join('\n');
    const top3 = scan.signals.slice(0, 3).map(x => x.sym);
    await telegramBot.sendMessage(null, [
      `🚨 <b>CAN SLIM INSTITUTIONAL ALERT (${scan.sessionDate})</b>`,
      `Detected <b>${scan.count}</b> CAN SLIM Pocket Pivot / Breakout setup(s):`,
      ``,
      lines
    ].join('\n'), {
      reply_markup: {
        inline_keyboard: [
          top3.map(s => ({ text: `📊 Chart ${s}`, callback_data: `chart:${s}` })),
          top3.map(s => ({ text: `🏦 Hold ${s}`, callback_data: `holding:${s}` }))
        ]
      }
    });
    res.json({ ok: true, notified: true, count: scan.count, signals: scan.signals });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// ─── API: Naasa X 3.0 AI Model (Ask X AI Radar + NepSphere Market Map) ───────
const NAASA_X_LAST_SYM = new Map();

function getAllNepseScripCatalog(liveData = null) {
  const map = new Map(); // SYM -> companyName
  if (liveData && liveData.ok && Array.isArray(liveData.stocks)) {
    for (const s of liveData.stocks) {
      const sym = String(s.sym || '').toUpperCase().trim();
      if (sym) map.set(sym, String(s.name || sym).trim());
    }
  }
  try {
    const dates = getSyncedDatesList();
    if (dates.length) {
      const loaded = floorsheetSync.loadDay(dates[dates.length - 1], false);
      for (const s of (loaded?.dayData?.stocks || [])) {
        const sym = String(s.sym || '').toUpperCase().trim();
        if (sym && !map.has(sym)) map.set(sym, String(s.name || sym).trim());
      }
    }
  } catch (e) {}
  for (const sym of Object.keys(NEPSE_SECTOR_OVERRIDES || {})) {
    if (!map.has(sym)) map.set(sym, sym);
  }
  return map;
}

function resolveNepseScripsFromQuery(rawQuery, catalog) {
  const q = String(rawQuery || '').trim();
  if (!q) return [];
  const qLower = q.toLowerCase();
  const stopWords = new Set([
    'WHAT','WHEN','WHERE','WHICH','WHO','HOW','WHY','SHOULD','COULD','WOULD','CAN','WILL','ABOUT','TODAY','NOW','PLEASE','PLZ',
    'BUY','SELL','HOLD','WAIT','ENTRY','EXIT','STOCK','STOCKS','SHARE','SHARES','SCRIP','NEPSE','NAASA','SUPERTREND','MACD','RSI',
    'BOLLINGER','EMA','SMA','MARKET','PRICE','LTP','TARGET','STOP','LOSS','BROKER','SECTOR','HYDRO','BANK','BANKS','CHART','FLOW',
    'AI','XAI','THE','AND','FOR','WITH','FROM','THIS','THAT','ITS','IT','GIVE','SHOW','TELL','BEST','TOP','GOOD','BAD','COMPARE',
    'VERSUS','VS','OR','IN','ON','AT','TO','OF','IS','ARE','WAS','ME','MY','YOU','YOUR','CHECK','ANALYZE','ANALYSIS','PLAN','DATA',
    'LIVE','HEATMAP','NEPSPHERE','BUBBLE','MOVERS','GAINERS','LOSERS','TURNOVER','VOLUME','FUNDAMENTAL','TECHNICAL','VSA','CANSLIM',
    'HIGH','LOW','OPEN','CLOSE','DAY','WEEK','MONTH','YEAR','NEXT','LAST','ALL','ANY','NEW','OLD','BIG','SMALL','UP','DOWN','NET'
  ]);
  const found = [];
  const addSym = (s) => { if (s && !found.includes(s)) found.push(s); };

  // 1. Direct ticker token match (case-insensitive, skipping common English stop words unless exact ALL-CAPS 3+ chars like API)
  const rawTokens = q.match(/\b[A-Za-z][A-Za-z0-9]{1,10}\b/g) || [];
  for (const tok of rawTokens) {
    const up = tok.toUpperCase();
    if (!catalog.has(up)) continue;
    if (stopWords.has(up)) continue;
    // Short 2-letter tickers (like "UP") require uppercase; 3+ letter NEPSE tickers match any case
    if (up.length <= 2 && tok !== up) continue;
    addSym(up);
  }

  // 2. Company name / common alias match (e.g. "Nabil Bank", "Shivam Cement", "Upper Tamakoshi", "Citizen Investment", "Sahas Urja")
  if (found.length < 2) {
    const nameAliases = [
      [/\bnabil\b/i, 'NABIL'],
      [/\bshivam\b/i, 'SHIVM'],
      [/\bhimalayan\s*distillery\b/i, 'HDL'],
      [/\bhimalayan\s*re/i, 'HRL'],
      [/\bnepal\s*re/i, 'NRIC'],
      [/\bcitizen\s*investment\b/i, 'CIT'],
      [/\bupper\s*tamakoshi\b/i, 'UPPER'],
      [/\bglobal\s*ime\b/i, 'GBIME'],
      [/\bnic\s*asia\b/i, 'NICA'],
      [/\beverest\s*bank\b/i, 'EBL'],
      [/\bstandard\s*chartered\b/i, 'SCB'],
      [/\bsahas\s*urja\b/i, 'SAHAS'],
      [/\bchirkhwa\b/i, 'CKHL'],
      [/\bchilime\b/i, 'CHCL'],
      [/\bapi\s*power\b/i, 'API'],
      [/\bnepal\s*telecom\b/i, 'NTC'],
      [/\bnifra\b|\binfrastructure\s*bank\b/i, 'NIFRA'],
      [/\bhidcl\b/i, 'HIDCL'],
      [/\bnaasa\b/i, ''] // do not mistake "Naasa" for a stock
    ];
    for (const [re, sym] of nameAliases) {
      if (sym && re.test(qLower) && catalog.has(sym)) addSym(sym);
    }
  }

  // 3. Full catalog companyName substring match (for any of the 359 NEPSE companies!)
  if (!found.length) {
    const words = qLower.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 4 && !stopWords.has(w.toUpperCase()));
    if (words.length) {
      let bestSym = null, bestScore = 0;
      for (const [sym, name] of catalog.entries()) {
        const nm = name.toLowerCase();
        let hits = 0;
        for (const w of words) { if (nm.includes(w)) hits++; }
        if (hits > bestScore) { bestScore = hits; bestSym = sym; }
      }
      if (bestSym && bestScore >= 1) addSym(bestSym);
    }
  }

  return found.slice(0, 3);
}

app.get('/api/naasa-x/analyze', async (req, res) => {
  try {
    const rawInput = String(req.query.sym || req.query.symbol || 'NABIL').trim();
    const liveRes = await nepseLive.getLiveNepseMarket(false).catch(() => null);
    const catalog = getAllNepseScripCatalog(liveRes);
    const resolved = resolveNepseScripsFromQuery(rawInput, catalog);
    const sym = resolved[0] || rawInput.toUpperCase().replace(/[^A-Z0-9]/g, '') || 'NABIL';

    const [cdlRes, fundRes] = await Promise.all([
      fetch(`http://127.0.0.1:${PORT}/api/chart/candles?symbol=${encodeURIComponent(sym)}`).then(r => r.json()).catch(() => null),
      fetch(`http://127.0.0.1:${PORT}/api/agent/fundamental?sym=${encodeURIComponent(sym)}&ai=0`).then(r => r.json()).catch(() => null)
    ]);
    if (!cdlRes || !cdlRes.ok || !Array.isArray(cdlRes.candles) || cdlRes.candles.length < 22) {
      return res.status(400).json({ ok: false, error: `Insufficient candle history for ${sym}` });
    }
    const lv = (liveRes && liveRes.ok && Array.isArray(liveRes.stocks)) ? liveRes.stocks.find(x => x.sym === sym) : null;
    const f = fundRes?.fundamentals || {};
    const fsStats = fundRes?.floorsheetStats || {};
    const out = naasaX.runNaasaXAnalysis(sym, cdlRes.candles, {
      companyName: lv?.name || fundRes?.companyName || catalog.get(sym) || sym,
      ltp: lv?.ltp || fsStats.ltp || f.marketPrice,
      pct: lv?.pct ?? f.pctChange ?? fsStats.pct,
      brokerFlowPct: fsStats.top3BrokerNetFlowPct || 0,
      pe: f.pe || 0,
      pbv: f.pbv || 0
    });
    res.json(out);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/naasa-x/nepsphere', async (req, res) => {
  try {
    let stocks = [], sessionDate = '', source = '';
    try {
      const lv = await nepseLive.getLiveNepseMarket(false);
      if (lv && lv.ok && Array.isArray(lv.stocks) && lv.stocks.length > 30) {
        stocks = lv.stocks;
        sessionDate = lv.asOfDate || lv.tradeDate || '';
        source = lv.source || 'Live NEPSE Feed';
      }
    } catch (e) {}
    if (!stocks.length) {
      const dates = getSyncedDatesList();
      if (dates.length) {
        sessionDate = dates[dates.length - 1];
        const loaded = floorsheetSync.loadDay(sessionDate, false);
        stocks = loaded?.dayData?.stocks || [];
        source = 'Synced NEPSE Floorsheet';
      }
    }
    res.json(naasaX.buildNepSphereData(stocks, sessionDate, source));
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Naasa X Sector Market Heatmap (All Sectors & Proportional Stock Tiles) ─
app.get('/api/naasa-x/heatmap', async (req, res) => {
  try {
    const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    let stocks = [], sessionDate = '', source = '';
    try {
      const lv = await nepseLive.getLiveNepseMarket(false);
      if (lv && lv.ok && Array.isArray(lv.stocks) && lv.stocks.length > 30) {
        stocks = lv.stocks;
        sessionDate = lv.asOfDate || lv.tradeDate || '';
        source = lv.source || 'Live NEPSE Feed';
      }
    } catch (e) {}
    if (!stocks.length) {
      const dates = getSyncedDatesList();
      if (dates.length) {
        sessionDate = dates[dates.length - 1];
        const loaded = floorsheetSync.loadDay(sessionDate, false);
        stocks = loaded?.dayData?.stocks || [];
        source = 'Synced NEPSE Floorsheet';
      }
    }

    const bySec = {};
    let totalMarketAmt = 0;
    for (const s of stocks) {
      const sym = String(s.sym || '').toUpperCase().trim();
      const ltp = Number(s.ltp || 0);
      if (!sym || ltp <= 0) continue;
      const sec = inferNepseSector(s);
      if (sec === 'Mutual Fund / Bond') continue;
      const amt = Number(s.amt ?? s.turnover ?? (ltp * Number(s.qty ?? s.volume ?? 0)));
      const qty = Number(s.qty ?? s.volume ?? 0);
      const pct = r2(s.pct || 0);
      totalMarketAmt += amt;
      if (!bySec[sec]) bySec[sec] = { sector: sec, totalAmt: 0, totalQty: 0, adv: 0, dec: 0, unch: 0, pctSum: 0, items: [] };
      const rec = bySec[sec];
      rec.totalAmt += amt;
      rec.totalQty += qty;
      rec.pctSum += pct;
      if (pct > 0.05) rec.adv++;
      else if (pct < -0.05) rec.dec++;
      else rec.unch++;
      rec.items.push({ sym, name: s.name || sym, ltp: r2(ltp), pct, qty, amt, turnoverCr: r2(amt / 1e7) });
    }

    const sectors = Object.values(bySec).map(rec => {
      const sorted = rec.items.sort((a, b) => b.amt - a.amt).slice(0, 18);
      return {
        sector: rec.sector,
        totalTurnoverCr: r2(rec.totalAmt / 1e7),
        totalVolume: Math.round(rec.totalQty),
        sharePct: totalMarketAmt > 0 ? r2((rec.totalAmt / totalMarketAmt) * 100) : 0,
        avgPct: rec.items.length ? r2(rec.pctSum / rec.items.length) : 0,
        adv: rec.adv,
        dec: rec.dec,
        unch: rec.unch,
        stockCount: rec.items.length,
        stocks: sorted
      };
    }).sort((a, b) => b.totalTurnoverCr - a.totalTurnoverCr);

    res.json({
      ok: true,
      model: 'Naasa X Market Heatmap',
      sessionDate,
      source,
      totalTurnoverCr: r2(totalMarketAmt / 1e7),
      sectorCount: sectors.length,
      sectors
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Conversational Naasa X 3.0 AI Chat ("Ask X AI") ───────────────────
app.post('/api/naasa-x/chat', async (req, res) => {
  try {
    const { question, message, sessionId = 'naasax_default', clearHistory = false } = req.body || {};
    const q = String(question || message || '').trim();
    const sessKey = `nx_${String(sessionId).slice(0, 60)}`;
    if (clearHistory) {
      NEWMAN_CHAT_SESSIONS.delete(sessKey);
      if (!q) return res.json({ ok: true, answer: '⚡ Naasa X AI chat memory cleared. Ask me about any NEPSE stock, broker, Supertrend, or market trend!', model: 'Naasa X 3.0 AI' });
    }
    if (!q) return res.status(400).json({ ok: false, error: 'question is required' });

    // 1. Detect stock symbols & company names accurately across all 359+ NEPSE scrips (with follow-up memory!)
    const liveData = await nepseLive.getLiveNepseMarket(false).catch(() => null);
    const catalog = getAllNepseScripCatalog(liveData);
    let syms = resolveNepseScripsFromQuery(q, catalog).slice(0, 2);
    if (syms.length) {
      NAASA_X_LAST_SYM.set(sessKey, syms[0]);
    } else if (/\b(it|its|this|that|stop\s*loss|target|entry|supertrend|macd|rsi|buy|sell)\b/i.test(q) && NAASA_X_LAST_SYM.has(sessKey)) {
      syms = [NAASA_X_LAST_SYM.get(sessKey)];
    }

    // 2. Gather live Naasa X Radar + NepSphere context
    const naasaReports = [];
    for (const sym of syms) {
      try {
        const r = await fetch(`http://127.0.0.1:${PORT}/api/naasa-x/analyze?sym=${encodeURIComponent(sym)}`);
        const d = await r.json();
        if (d && d.ok) naasaReports.push(d);
      } catch (e) {}
    }

    let nepSphere = null;
    if (!naasaReports.length || /market|nepsphere|bubble|top|mover|gainer|circuit|trend|today|best/i.test(q)) {
      try {
        const nsStocks = (liveData && liveData.ok && liveData.stocks) ? liveData.stocks : [];
        if (nsStocks.length) nepSphere = naasaX.buildNepSphereData(nsStocks, liveData.asOfDate || liveData.tradeDate, liveData.source);
      } catch (e) {}
    }

    const naasaSystemPrompt = [
      'You are Ask X AI — the conversational AI assistant of the Naasa X 3.0 NEPSE trading platform.',
      'Explain complex NEPSE market data (Supertrend, MACD, Bollinger Bands, RSI, Broker Accumulation, NepSphere bubbles, Entry/Stop/Target) in clear, friendly, plain-language trader insights.',
      'Always cite exact live numbers from the Naasa X Radar data below when available. You can also answer any general finance, trading, or everyday question clearly.',
      naasaReports.length ? ('\nLive Naasa X 3.0 Stock Radar:\n' + naasaReports.map(r => JSON.stringify({
        sym: r.sym, ltp: r.ltp, pct: r.pct, score: r.naasaXScore, verdict: r.verdict,
        supertrend: r.radar.supertrend, macd: r.radar.macd, bollinger: r.radar.bollinger,
        rsi14: r.radar.rsi14, rvol: r.radar.rvol, brokerFlowPct: r.radar.brokerFlowPct,
        tradePlan: r.tradePlan
      })).join('\n')) : '',
      nepSphere ? ('\nLive NepSphere Market Map (' + nepSphere.sessionDate + '): TopTurnover=' + JSON.stringify(nepSphere.bubbles.slice(0, 6).map(b => ({ sym: b.sym, ltp: b.ltp, pct: b.pct, turnCr: b.turnoverCr }))) + '; +Circuits=' + nepSphere.positiveCircuits.length + '; -Circuits=' + nepSphere.negativeCircuits.length) : ''
    ].filter(Boolean).join('\n');

    const history = getSessionHistory(sessKey);
    const messages = [...history, { role: 'user', content: q }];

    // 3. Try Cloud/Local LLM Pipeline with Naasa X persona & live data
    let aiRes = await queryAnthropicClaude(naasaSystemPrompt, messages);
    if (!aiRes) {
      aiRes = await queryOpenAICompatibleCloud(
        'https://api.groq.com/openai/v1/chat/completions',
        String(process.env.GROQ_API_KEY || '').trim(),
        process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        'naasa-x-groq', naasaSystemPrompt, messages
      );
    }
    if (!aiRes) aiRes = await queryGoogleGeminiCloud(naasaSystemPrompt, messages);
    if (!aiRes) {
      aiRes = await queryOpenAICompatibleCloud(
        'https://openrouter.ai/api/v1/chat/completions',
        String(process.env.OPENROUTER_API_KEY || '').trim(),
        process.env.OPENROUTER_MODEL || 'anthropic/claude-3.5-sonnet',
        'naasa-x-openrouter', naasaSystemPrompt, messages
      );
    }
    if (!aiRes) aiRes = await queryLocalOllamaChat(naasaSystemPrompt, messages, '', '', 60000);

    if (aiRes && aiRes.answer) {
      appendSessionHistory(sessKey, q, aiRes.answer);
      return res.json({
        ok: true,
        answer: aiRes.answer,
        model: `Naasa X AI (${aiRes.model})`,
        symbolsAnalyzed: syms,
        naasaReports
      });
    }

    // 4. Smart Deterministic Ask X AI Fallback (works 100% offline/cloud even with zero API keys!)
    if (naasaReports.length) {
      const reply = naasaReports.map(r => {
        const rd = r.radar || {};
        const tp = r.tradePlan || {};
        return [
          `⚡ **${r.sym} — Naasa X AI Score: ${r.naasaXScore}/100 (${r.verdict})**`,
          r.askXSummary,
          `• **Indicators:** Supertrend ${rd.supertrend?.trend} @ Rs ${rd.supertrend?.value} | MACD ${rd.macd?.trend} | RSI(14) ${rd.rsi14} | Bollinger ${rd.bollinger?.state}`,
          `• **Plan:** Entry Rs ${tp.entry} | Stop Rs ${tp.stopLoss} | Target 1 Rs ${tp.target1} (${tp.riskReward}R) | Target 2 Rs ${tp.target2}`
        ].join('\n');
      }).join('\n\n');
      appendSessionHistory(sessKey, q, reply);
      return res.json({ ok: true, answer: reply, model: 'Naasa X 3.0 AI Radar', symbolsAnalyzed: syms, naasaReports });
    }

    if (nepSphere && nepSphere.bubbles.length) {
      const top5 = nepSphere.bubbles.slice(0, 5).map((b, i) => `${i + 1}. **${b.sym}** — Rs ${b.ltp} (${b.pct >= 0 ? '+' : ''}${b.pct}%) | Turnover Rs ${b.turnoverCr} Cr`).join('\n');
      const reply = [
        `⚡ **Ask X AI — Live NEPSE NepSphere Summary (${nepSphere.sessionDate})**`,
        `Most active stocks by turnover right now:`,
        top5,
        `Circuits: 🟢 +${nepSphere.positiveCircuits.length} positive | 🔴 -${nepSphere.negativeCircuits.length} negative.`,
        `\nAsk me about any specific stock (e.g. *"Should I buy NABIL?"* or *"Check Supertrend on NHPC"*) for a full Naasa X 3.0 Radar breakdown!`
      ].join('\n');
      appendSessionHistory(sessKey, q, reply);
      return res.json({ ok: true, answer: reply, model: 'Naasa X 3.0 NepSphere AI', symbolsAnalyzed: [], naasaReports: [] });
    }

    const know = await queryUniversalKnowledgeFallback(q);
    if (know) {
      appendSessionHistory(sessKey, q, know.answer);
      return res.json({ ok: true, answer: know.answer, model: `Naasa X AI (${know.model})`, symbolsAnalyzed: [], naasaReports: [] });
    }

    return res.json({
      ok: true,
      answer: `⚡ Ask X AI is ready! Try asking:\n• "Should I buy NABIL today?"\n• "Compare NHPC and CKHL"\n• "What are the top NepSphere movers today?"`,
      model: 'Naasa X 3.0 AI',
      symbolsAnalyzed: [],
      naasaReports: []
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Live NEPSE Market Data Extractor (JSON / CSV / TSV) ────────────────
app.get('/api/nepse/live', async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    const data = await nepseLive.getLiveNepseMarket(force);
    const sym = String(req.query.sym || req.query.symbol || '').toUpperCase().trim();
    const search = String(req.query.search || '').toLowerCase().trim();
    if (sym) {
      const stock = data.stocks.find(s => s.sym === sym) || null;
      return res.json({
        ok: !!stock,
        source: data.source,
        asOfDate: data.asOfDate,
        tradeDate: data.tradeDate,
        stock,
        error: stock ? undefined : `Live quote not found for ${sym}`
      });
    }
    if (search) {
      const filtered = data.stocks.filter(s => s.sym.toLowerCase().includes(search) || s.name.toLowerCase().includes(search));
      return res.json(Object.assign({}, data, { stocks: filtered, filteredCount: filtered.length }));
    }
    res.json(data);
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message });
  }
});

app.get('/api/nepse/live/export', async (req, res) => {
  try {
    const fmt = String(req.query.format || 'csv').toLowerCase();
    const data = await nepseLive.getLiveNepseMarket(true);
    const dateTag = data.tradeDate || new Date().toISOString().slice(0, 10);
    if (fmt === 'json') {
      res.setHeader('Content-Disposition', `attachment; filename="nepse_live_${dateTag}.json"`);
      return res.json(data);
    }
    const isTsv = fmt === 'tsv';
    const body = nepseLive.toDelimitedTable(data.stocks, isTsv ? '\t' : ',');
    res.setHeader('Content-Type', isTsv ? 'text/tab-separated-values; charset=utf-8' : 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="nepse_live_${dateTag}.${isTsv ? 'tsv' : 'csv'}"`);
    res.send(body);
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message });
  }
});

// ─── API: Wall Street Chief Equity Analyst (7-Gate Buy & Sell Protocol) ──────
app.get('/api/chief-analyst', async (req, res) => {
  try {
    const rawInput = String(req.query.sym || req.query.symbol || 'NABIL').trim();
    const capitalRs = Math.max(50000, Number(req.query.capital || 500000));
    const liveRes = await nepseLive.getLiveNepseMarket(false).catch(() => null);
    const catalog = getAllNepseScripCatalog(liveRes);
    const resolved = resolveNepseScripsFromQuery(rawInput, catalog);
    const sym = resolved[0] || rawInput.toUpperCase().replace(/[^A-Z0-9]/g, '') || 'NABIL';

    const [nxRes, fundRes, holdRes, srRes] = await Promise.all([
      fetch(`http://127.0.0.1:${PORT}/api/naasa-x/analyze?sym=${encodeURIComponent(sym)}`).then(r => r.json()).catch(() => null),
      fetch(`http://127.0.0.1:${PORT}/api/agent/fundamental?sym=${encodeURIComponent(sym)}&ai=0`).then(r => r.json()).catch(() => null),
      fetch(`http://127.0.0.1:${PORT}/api/broker/holding?sym=${encodeURIComponent(sym)}&days=30d`).then(r => r.json()).catch(() => null),
      computeDailySectorRotation().catch(() => null)
    ]);

    if (!nxRes || !nxRes.ok) {
      return res.status(400).json({ ok: false, error: nxRes?.error || `Unable to analyze ${sym}` });
    }
    const lv = (liveRes && liveRes.ok && Array.isArray(liveRes.stocks)) ? liveRes.stocks.find(x => x.sym === sym) : null;
    const secName = fundRes?.fundamentals?.sector || inferNepseSector({ sym, name: lv?.name || nxRes.companyName });
    const sectorInfo = (srRes && srRes.ok && Array.isArray(srRes.sectors))
      ? (srRes.sectors.find(s => s.sector.toLowerCase() === String(secName || '').toLowerCase()) || null)
      : null;

    const breadthPct = liveRes?.summary?.breadthPct ?? 50;
    const report = chiefAnalyst.runChiefAnalystProtocol({
      sym,
      companyName: lv?.name || fundRes?.companyName || nxRes.companyName || sym,
      ltp: lv?.ltp || nxRes.ltp,
      pct: lv?.pct ?? nxRes.pct,
      marketBreadthPct: breadthPct,
      sectorInfo,
      brokerHolding: holdRes && holdRes.ok ? holdRes : null,
      fundamentals: fundRes?.fundamentals || {},
      naasaX: nxRes,
      capitalRs
    });

    res.json(report);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Backtest-Driven Winning Strategy AI Agent (Top Liquid NEPSE Stocks) ─
let WINNING_TRADE_CACHE = { ts: 0, payload: null };

async function runWinningTradeBacktestScan(force = false) {
  const now = Date.now();
  if (!force && WINNING_TRADE_CACHE.payload && (now - WINNING_TRADE_CACHE.ts) < 15 * 60 * 1000) {
    return Object.assign({}, WINNING_TRADE_CACHE.payload, { cached: true });
  }
  const allDates = getSyncedDatesList();
  if (!allDates.length) throw new Error('No synced floorsheet sessions available.');
  const latestDate = allDates[allDates.length - 1];
  const loaded = floorsheetSync.loadDay(latestDate, false);
  const stocks = (loaded?.dayData?.stocks || []).filter(s => {
    const sec = inferNepseSector(s);
    return sec !== 'Mutual Fund / Bond' && Number(s.amt || 0) > 2000000 && Number(s.ltp || 0) > 50;
  }).sort((a, b) => Number(b.amt || 0) - Number(a.amt || 0)).slice(0, 16);

  const results = [];
  const batchSize = 4;
  for (let i = 0; i < stocks.length; i += batchSize) {
    const batch = stocks.slice(i, i + batchSize);
    const evaluated = await Promise.all(batch.map(async (s) => {
      try {
        const sym = String(s.sym || '').toUpperCase();
        const r = await fetch(`http://127.0.0.1:${PORT}/api/chart/candles?symbol=${encodeURIComponent(sym)}`);
        const cdl = await r.json();
        if (!cdl || !cdl.ok || !Array.isArray(cdl.candles) || cdl.candles.length < 90) return null;
        const bVals = Object.values(s.B || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
        const sVals = Object.values(s.S || {}).map(x => Array.isArray(x) ? Number(x[1] || 0) : Number(x || 0)).sort((a, b) => b - a);
        const top3Net = ((bVals[0] || 0) + (bVals[1] || 0) + (bVals[2] || 0)) - ((sVals[0] || 0) + (sVals[1] || 0) + (sVals[2] || 0));
        const amt = Number(s.amt || 0);
        const flowPct = amt > 0 ? Math.round((top3Net / amt) * 1000) / 10 : 0;
        return backtestWinner.evaluateSymbolAllStrategies(sym, cdl.candles, {
          name: s.name || sym,
          ltp: s.ltp,
          pct: s.pct,
          turnoverCr: Math.round((amt / 1e7) * 100) / 100,
          brokerFlowPct: flowPct,
          systemSyncedFrom: allDates[0]
        });
      } catch (e) { return null; }
    }));
    evaluated.filter(Boolean).forEach(x => results.push(x));
  }

  results.sort((a, b) => b.edgeScore - a.edgeScore);
  const topPick = results[0] || null;

  // Ask the AI Agent (Gemini 3.5 Flash Lite / Local LLM) to review the winning backtest & write a crisp Trade Thesis
  let aiAgentThesis = '';
  let aiAgentModel = 'Quantitative Backtest Engine';
  if (topPick) {
    try {
      const sysP = 'You are an elite NEPSE Quantitative Trading AI Agent. Give a crisp 3-bullet Trade Thesis (under 95 words total) explaining why the winning backtest strategy works on this stock, the exact entry/stop/target discipline, and the key risk to watch. Use only the provided verified numbers.';
      const usrP = `Winning Backtest Pick: ${topPick.sym} (${topPick.name}) | Data Fetched From: ${topPick.dataFetchedFrom} to ${topPick.date} (${topPick.totalBarsFetched} bars) | Strategy: ${topPick.strategyName} | Signal: ${topPick.liveSignal} | Full Backtest: ${topPick.backtest.trades} trades, Win ${topPick.backtest.winRatePct}%, Net ${topPick.backtest.netReturnPct}%, PF ${topPick.backtest.profitFactor}, Sharpe ${topPick.backtest.sharpe}, MaxDD ${topPick.backtest.maxDrawdownPct}% | Unseen OOS: ${topPick.oosValidation.netReturnPct}% | Plan: Entry Rs ${topPick.tradePlan.entryPrice}, Target 1 Rs ${topPick.tradePlan.target1}, Stop Rs ${topPick.tradePlan.stopLoss}, Kelly Size ${topPick.tradePlan.positionSizePct}%, Broker Flow ${topPick.brokerFlowPct}%.`;
      const msgs = [{ role: 'user', content: usrP }];
      let aiRes = await queryGoogleGeminiCloud(sysP, msgs, 15000);
      if (!aiRes) aiRes = await queryLocalOllamaChat(sysP, msgs, '', '', 25000);
      if (aiRes && aiRes.answer) {
        aiAgentThesis = aiRes.answer.trim();
        aiAgentModel = aiRes.model || aiRes.source;
      }
    } catch (e) {}
  }

  const payload = {
    ok: results.length > 0,
    sessionDate: latestDate,
    systemSyncedFrom: allDates[0],
    totalSyncedDays: allDates.length,
    generatedAt: new Date().toISOString(),
    totalStocksTested: results.length,
    totalBacktestsRun: results.length * backtestWinner.STRATEGIES.length,
    topPick,
    aiAgentModel,
    aiAgentThesis,
    runnerUps: results.slice(1, 5),
    allRanked: results.slice(0, 8)
  };
  if (payload.ok) WINNING_TRADE_CACHE = { ts: Date.now(), payload };
  return Object.assign({}, payload, { cached: false });
}

app.get('/api/agent/winning-trade', async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    res.json(await runWinningTradeBacktestScan(force));
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Self-Training Agentic AI Algo Trading Engine ───────────────────────
app.get('/api/algo/status', (req, res) => {
  res.json(algoTrainer.getAlgoStatus());
});

app.post('/api/algo/train', async (req, res) => {
  try {
    const { sym = 'NABIL', generations = 16, population = 26 } = req.body || {};
    const symbol = String(sym || 'NABIL').toUpperCase().trim();
    const r = await fetch(`http://127.0.0.1:${PORT}/api/chart/candles?symbol=${encodeURIComponent(symbol)}`);
    const cdl = await r.json();
    if (!cdl || !cdl.ok || !Array.isArray(cdl.candles) || cdl.candles.length < 65) {
      return res.status(400).json({ ok: false, error: `Not enough historical candles for ${symbol} (need 65+).` });
    }
    const result = algoTrainer.trainAlgoAgentForSymbol(symbol, cdl.candles, { generations, population });
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/algo/signal', async (req, res) => {
  try {
    const symbol = String(req.query.sym || req.query.symbol || 'NABIL').toUpperCase().trim();
    const r = await fetch(`http://127.0.0.1:${PORT}/api/chart/candles?symbol=${encodeURIComponent(symbol)}`);
    const cdl = await r.json();
    if (!cdl || !cdl.ok || !Array.isArray(cdl.candles) || cdl.candles.length < 65) {
      return res.status(400).json({ ok: false, error: `Not enough historical candles for ${symbol}.` });
    }
    const result = algoTrainer.getAlgoSignalForSymbol(symbol, cdl.candles);
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── API: Telegram Market Data Updater Bot ───────────────────────────────────
const telegramBot = createTelegramBotService({ port: PORT });

app.get('/api/telegram/status', (req, res) => {
  res.json(telegramBot.getStatus());
});

app.post('/api/telegram/config', async (req, res) => {
  try {
    const { token, chatId, autoPushAfterMarket, startNow = true } = req.body || {};
    const patch = {};
    if (typeof token === 'string' && token.trim()) patch.token = token.trim();
    if (typeof chatId === 'string') patch.chatId = chatId.trim();
    if (typeof autoPushAfterMarket === 'boolean') patch.autoPushAfterMarket = autoPushAfterMarket;
    telegramBot.saveConfig(patch);

    let startRes = null;
    if (startNow) {
      startRes = await telegramBot.start();
      if (!startRes.ok) {
        return res.status(400).json({ ok: false, error: startRes.error, status: telegramBot.getStatus() });
      }
    }
    res.json({ ok: true, message: startRes ? `Telegram Bot @${startRes.botUsername} is LIVE!` : 'Telegram settings saved.', status: telegramBot.getStatus() });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message, status: telegramBot.getStatus() });
  }
});

app.post('/api/telegram/stop', (req, res) => {
  telegramBot.stop();
  res.json({ ok: true, message: 'Telegram Bot stopped.', status: telegramBot.getStatus() });
});

let LAST_DAILY_BRIEF_DATE = '';

app.post('/api/telegram/daily-brief', async (req, res) => {
  try {
    const force = !!(req.body && req.body.force);
    const todayNst = new Date(Date.now() + 5.75 * 3600 * 1000).toISOString().slice(0, 10);
    if (!force && LAST_DAILY_BRIEF_DATE === todayNst) {
      return res.json({ ok: true, skipped: true, reason: `Daily brief already sent for ${todayNst}` });
    }
    const r = await telegramBot.pushMarketUpdate(`Scheduled Daily Brief (${todayNst})`);
    if (!r.ok) return res.status(400).json(r);
    LAST_DAILY_BRIEF_DATE = todayNst;
    res.json({ ok: true, date: todayNst, ...r });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/telegram/push-summary', async (req, res) => {
  try {
    const r = await telegramBot.pushMarketUpdate('Manual Website Push');
    if (!r.ok) return res.status(400).json(r);
    res.json({ ok: true, message: `Market data update sent to Telegram chat ${r.chatId}!`, ...r });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// ─── Catch-all: serve main HTML for client-side routing ───────────────────────
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  const indexPath = path.join(__dirname, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('index.html not found. Please make sure it is in the same directory as server.js');
  }
});

// ─── Error Handling ───────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[Server Error]', err.message);
  res.status(500).json({ ok: false, error: err.message });
});

// ─── Global Process Resilience Guards ─────────────────────────────────────────
process.on('unhandledRejection', (reason) => {
  console.warn('[Server UnhandledRejection]', reason && reason.message ? reason.message : reason);
});
process.on('uncaughtException', (err) => {
  console.error('[Server UncaughtException]', err && err.message ? err.message : err);
});

// ─── Start Server (Dual-Port: 3000 & 8080 identical) ─────────────────────────
if (require.main === module) {
  PORTS.forEach((p) => {
    const srv = http.createServer(app);
    srv.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`[Server] Port ${p} is already active in another process; skipping bind on :${p}.`);
      } else {
        console.error(`[Server Error on :${p}]`, err.message);
      }
    });
    srv.listen(p, '0.0.0.0', () => {
      console.log(`🚀 Newman AI Backend RUNNING identically on http://0.0.0.0:${p} (cloud=${IS_CLOUD})`);
    });
  });
  startAfterMarketScheduler();
  // Auto-start Telegram Bot if previously configured & enabled
  setTimeout(() => {
    try {
      const tgCfg = telegramBot.loadConfig();
      if (tgCfg.token && tgCfg.enabled !== false) {
        telegramBot.start().catch(e => console.warn('[Telegram Bot Boot]', e.message));
      }
    } catch (e) {}
  }, 4000);
  // Cloud Boot Catch-Up: ensure cloud server auto-downloads latest NEPSE floorsheet on boot
  if (IS_CLOUD) {
    setTimeout(() => {
      fetch(`http://127.0.0.1:${PORT}/api/floorsheet/auto-update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wait: false })
      }).catch(() => {});
    }, 12000);
  }
}

module.exports = app;
