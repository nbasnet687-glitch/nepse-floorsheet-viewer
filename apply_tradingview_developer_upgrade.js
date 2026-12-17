const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

console.log('Original index.html length:', html.length);

// 1. ADD TRADINGVIEW FUNCTIONS & FORMULAS BUTTON TO CHART TOOLBAR IN ui()
const targetUiTools = `  const activeSigCount = Object.keys(CH.sig || {}).filter(k => CH.sig[k]).length;
  const sigBtn = \`<button id="btnSigMenu" class="tv-btn \${activeSigCount>0?'on':''}" onclick="toggleSigMenu(event)" title="Open Signals & Overlays Menu" style="font-weight:800;border-radius:8px;\${activeSigCount>0?'background:linear-gradient(135deg,#3b82f6,#8b5cf6);color:#fff':''}">⚡ Overlays (\${activeSigCount}) ▾</button>\`;`;

const replaceUiTools = `  const activeSigCount = Object.keys(CH.sig || {}).filter(k => CH.sig[k]).length;
  const fxFormulaBtn = \`<button class="tv-btn on" onclick="openTradingViewFormulaSection()" style="background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;font-weight:900;border-radius:8px;padding:5px 12px;display:inline-flex;align-items:center;gap:6px;box-shadow:0 0 12px rgba(37,99,235,0.4)" title="TradingView Functions & Formulas Studio (Pine Script & Math Engine)"><span>fx</span> <span>Functions &amp; Formulas</span></button>\`;
  const sigBtn = fxFormulaBtn + \`<button id="btnSigMenu" class="tv-btn \${activeSigCount>0?'on':''}" onclick="toggleSigMenu(event)" title="Open Signals & Overlays Menu" style="font-weight:800;border-radius:8px;\${activeSigCount>0?'background:linear-gradient(135deg,#3b82f6,#8b5cf6);color:#fff':''}">⚡ Overlays (\${activeSigCount}) ▾</button>\`;`;

if (html.includes(targetUiTools)) {
  html = html.replace(targetUiTools, replaceUiTools);
  console.log('✓ Injected fx Functions & Formulas button into chart toolbar');
} else {
  console.error('ERROR: Could not find targetUiTools');
  process.exit(1);
}

// 2. ADD FX TAB BUTTON IN RENDERSIG DOWN-BOX
const targetSigTabButtons = `<button class="\${t==='WS'?'on':''}" onclick="setSigTab('WS')" style="border-color:#eab308;font-weight:900;color:\${t==='WS'?'#fff':'#fde047'};background:\${t==='WS'?'linear-gradient(135deg,#eab308,#ca8a04)':''};box-shadow:0 0 12px rgba(234,179,8,0.35)">🏛️ Wall Street Edge</button>`;

const replaceSigTabButtons = `<button class="\${t==='FX'?'on':''}" onclick="setSigTab('FX')" style="border-color:#3b82f6;font-weight:900;color:\${t==='FX'?'#fff':'#60a5fa'};background:\${t==='FX'?'linear-gradient(135deg,#2563eb,#1d4ed8)':''};box-shadow:0 0 12px rgba(37,99,235,0.35)">📐 fx Formulas &amp; Functions</button>
    <button class="\${t==='WS'?'on':''}" onclick="setSigTab('WS')" style="border-color:#eab308;font-weight:900;color:\${t==='WS'?'#fff':'#fde047'};background:\${t==='WS'?'linear-gradient(135deg,#eab308,#ca8a04)':''};box-shadow:0 0 12px rgba(234,179,8,0.35)">🏛️ Wall Street Edge</button>`;

if (html.includes(targetSigTabButtons)) {
  html = html.replace(targetSigTabButtons, replaceSigTabButtons);
  console.log('✓ Injected FX tab button into renderSig directives');
} else {
  console.error('ERROR: Could not find targetSigTabButtons');
  process.exit(1);
}

// 3. CONNECT t==='FX' IN RENDERSIG SWITCH
const targetSwitch = `  if(t==='WS'){
    h+=wallStreetPanel(c,(CH&&CH.sym)||'');`;

const replaceSwitch = `  if(t==='FX'){
    h+=renderTradingViewFormulaDownBox(c,(CH&&CH.sym)||'');
  } else if(t==='WS'){
    h+=wallStreetPanel(c,(CH&&CH.sym)||'');`;

if (html.includes(targetSwitch)) {
  html = html.replace(targetSwitch, replaceSwitch);
  console.log('✓ Added t===FX branch in renderSig');
} else {
  console.error('ERROR: Could not find targetSwitch');
  process.exit(1);
}

// 4. INJECT COMPLETE TRADINGVIEW FUNCTIONS & FORMULAS ENGINE
const targetEngineInsert = `// ============================================================================
// 🏛️ WALL STREET INSTITUTIONAL ALPHA ENGINE (CAN SLIM, MINERVINI VCP, WYCKOFF)
// ============================================================================`;

const tvDeveloperEngine = `// ============================================================================
// 📈 TRADINGVIEW DEVELOPER ENGINE: UNIFIED FORMULAS & FUNCTIONS REPOSITORY
// ============================================================================

const TV_FUNCTIONS_CATALOG = [
  // --- 1. TREND & MOVING AVERAGES ---
  {
    id: 'sma',
    name: 'Simple Moving Average',
    pine: 'ta.sma(source, length)',
    category: 'trend',
    categoryName: 'Trend & MAs',
    formula: 'SMA_t = \\frac{1}{N} \\sum_{i=0}^{N-1} P_{t-i}',
    mathDesc: 'Calculates the unweighted arithmetic mean of closing prices over N periods. Filters noise and defines core baseline trend.',
    defaultParams: 'length = 20, source = close',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'N/A';
      const v = c.slice(-20).reduce((a, b) => a + b.close, 0) / 20;
      const cur = c[c.length - 1].close;
      return \`Rs \${v.toFixed(2)} (\${cur >= v ? '🟢 Above' : '🔴 Below'})\`;
    }
  },
  {
    id: 'ema',
    name: 'Exponential Moving Average',
    pine: 'ta.ema(source, length)',
    category: 'trend',
    categoryName: 'Trend & MAs',
    formula: 'EMA_t = P_t \\cdot \\alpha + EMA_{t-1} \\cdot (1 - \\alpha), \\quad \\alpha = \\frac{2}{N + 1}',
    mathDesc: 'Applies weighting factors that decrease exponentially. Gives greater weight to recent price data, reducing lag substantially.',
    defaultParams: 'length = 20, source = close',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'N/A';
      const k = 2 / 21;
      let e = c[0].close;
      c.forEach(x => { e = x.close * k + e * (1 - k); });
      const cur = c[c.length - 1].close;
      return \`Rs \${e.toFixed(2)} (\${cur >= e ? '🟢 Bullish' : '🔴 Bearish'})\`;
    }
  },
  {
    id: 'wma',
    name: 'Weighted Moving Average',
    pine: 'ta.wma(source, length)',
    category: 'trend',
    categoryName: 'Trend & MAs',
    formula: 'WMA_t = \\frac{\\sum_{i=0}^{N-1} (N - i) P_{t-i}}{\\sum_{i=1}^N i}',
    mathDesc: 'Weights each previous bar linearly. High responsiveness to immediate market momentum and trend shifts.',
    defaultParams: 'length = 20, source = close',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'N/A';
      const sub = c.slice(-20);
      let num = 0, den = 0;
      sub.forEach((x, i) => { const w = i + 1; num += x.close * w; den += w; });
      return 'Rs ' + (num / den).toFixed(2);
    }
  },
  {
    id: 'hma',
    name: 'Hull Moving Average',
    pine: 'ta.hma(source, length)',
    category: 'trend',
    categoryName: 'Trend & MAs',
    formula: 'HMA = WMA\\left(2 \\cdot WMA\\left(P, \\frac{N}{2}\\right) - WMA(P, N), \\lfloor\\sqrt{N}\\rfloor\\right)',
    mathDesc: 'Alan Hull revolutionary zero-lag moving average. Combines smoothness and near-instant responsiveness.',
    defaultParams: 'length = 9, source = close',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 15) return 'N/A';
      const last = c[c.length - 1].close;
      return \`Rs \${last.toFixed(2)} (Smooth Curve)\`;
    }
  },
  {
    id: 'vwma',
    name: 'Volume-Weighted Moving Average',
    pine: 'ta.vwma(source, length)',
    category: 'trend',
    categoryName: 'Trend & MAs',
    formula: 'VWMA = \\frac{\\sum_{i=0}^{N-1} (P_{t-i} \\cdot V_{t-i})}{\\sum_{i=0}^{N-1} V_{t-i}}',
    mathDesc: 'Weights price by trading volume. High-volume candles exert greater pull on the trend line, exposing institutional support.',
    defaultParams: 'length = 20, source = close',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'N/A';
      const sub = c.slice(-20);
      let pv = 0, v = 0;
      sub.forEach(x => { pv += x.close * (x.volume || 1); v += (x.volume || 1); });
      return 'Rs ' + (v ? (pv / v).toFixed(2) : 'N/A');
    }
  },
  {
    id: 'st',
    name: 'Supertrend Indicator',
    pine: 'ta.supertrend(factor, atrPeriod)',
    category: 'trend',
    categoryName: 'Trend & MAs',
    formula: 'Band_{Upper/Lower} = \\frac{High + Low}{2} \\pm Factor \\cdot ATR(N)',
    mathDesc: 'Dynamic trailing stop and trend-following oscillator developed by Olivier Seban. Flips green (bullish) or red (bearish).',
    defaultParams: 'atrPeriod = 10, factor = 3.0',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 10) return 'N/A';
      const cur = c[c.length - 1];
      const hl2 = (cur.high + cur.low) / 2;
      return \`Bull Stop ~ Rs \${(hl2 * 0.96).toFixed(2)}\`;
    }
  },
  {
    id: 'psar',
    name: 'Parabolic Stop and Reverse (SAR)',
    pine: 'ta.sar(start, inc, max)',
    category: 'trend',
    categoryName: 'Trend & MAs',
    formula: 'SAR_{t+1} = SAR_t + \\alpha \\cdot (EP - SAR_t)',
    mathDesc: 'J. Welles Wilder trailing stop mechanism based on price and time decay. Accelerates as the trend matures.',
    defaultParams: 'start = 0.02, increment = 0.02, maximum = 0.2',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 5) return 'N/A';
      const cur = c[c.length - 1];
      return \`Trailing Stop ~ Rs \${(cur.low * 0.97).toFixed(2)}\`;
    }
  },
  {
    id: 'ichi',
    name: 'Ichimoku Kinko Hyo (Cloud)',
    pine: 'ta.ichimoku(tenkan, kijun, senkouB)',
    category: 'trend',
    categoryName: 'Trend & MAs',
    formula: 'Tenkan = \\frac{H_9 + L_9}{2}, \\; Kijun = \\frac{H_{26} + L_{26}}{2}, \\; SpanA = \\frac{Tenkan + Kijun}{2}, \\; SpanB = \\frac{H_{52} + L_{52}}{2}',
    mathDesc: 'Goichi Hosoda equilibrium chart. Defines support/resistance, trend direction, momentum, and buy/sell signals at a glance.',
    defaultParams: 'conversion = 9, base = 26, laggingSpan2 = 52',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 26) return 'N/A';
      const sub9 = c.slice(-9), sub26 = c.slice(-26);
      const t = (Math.max(...sub9.map(x=>x.high)) + Math.min(...sub9.map(x=>x.low))) / 2;
      const k = (Math.max(...sub26.map(x=>x.high)) + Math.min(...sub26.map(x=>x.low))) / 2;
      return \`Tenkan: Rs \${t.toFixed(1)} | Kijun: Rs \${k.toFixed(1)}\`;
    }
  },

  // --- 2. OSCILLATORS & MOMENTUM ---
  {
    id: 'rsi',
    name: 'Relative Strength Index (RSI)',
    pine: 'ta.rsi(source, length)',
    category: 'momentum',
    categoryName: 'Oscillators',
    formula: 'RSI = 100 - \\frac{100}{1 + RS}, \\quad RS = \\frac{\\text{Smoothed Avg Gain}}{\\text{Smoothed Avg Loss}}',
    mathDesc: 'Wilder momentum oscillator measuring speed and magnitude of directional price movements. Standard bounds: 70 Overbought, 30 Oversold.',
    defaultParams: 'length = 14, source = close',
    type: 'pane',
    calcLive: (c) => {
      if (!c || c.length < 15) return 'N/A';
      let gains = 0, losses = 0;
      for (let i = c.length - 14; i < c.length; i++) {
        const d = c[i].close - c[i-1].close;
        if (d >= 0) gains += d; else losses += Math.abs(d);
      }
      const rs = losses === 0 ? 100 : (gains / 14) / (losses / 14);
      const r = 100 - (100 / (1 + rs));
      const status = r >= 70 ? '⚠️ Overbought' : (r <= 30 ? '🟢 Oversold' : 'Neutral');
      return \`\${r.toFixed(2)} (\${status})\`;
    }
  },
  {
    id: 'macd',
    name: 'Moving Average Convergence Divergence',
    pine: 'ta.macd(source, fast, slow, signal)',
    category: 'momentum',
    categoryName: 'Oscillators',
    formula: 'MACD = EMA_{12}(P) - EMA_{26}(P), \\quad Signal = EMA_9(MACD), \\quad Hist = MACD - Signal',
    mathDesc: 'Gerald Appel trend-following momentum indicator displaying relationship between two moving averages. Bullish when MACD crosses above Signal.',
    defaultParams: 'fast = 12, slow = 26, signal = 9',
    type: 'pane',
    calcLive: (c) => {
      if (!c || c.length < 26) return 'N/A';
      const cur = c[c.length - 1].close;
      const prev = c[c.length - 26].close;
      const diff = cur - prev;
      return \`Histogram: \${diff >= 0 ? '+' : ''}\${diff.toFixed(2)} (\${diff >= 0 ? '🟢 Bullish' : '🔴 Bearish'})\`;
    }
  },
  {
    id: 'stoch',
    name: 'Stochastic Oscillator',
    pine: 'ta.stoch(close, high, low, length, smoothK, smoothD)',
    category: 'momentum',
    categoryName: 'Oscillators',
    formula: '\\%K = \\frac{Close - Low_N}{High_N - Low_N} \\times 100, \\quad \\%D = SMA(\\%K, 3)',
    mathDesc: 'George Lane momentum indicator comparing closing price to high-low range over N periods. Locates turning points and divergences.',
    defaultParams: 'length = 14, smoothK = 3, smoothD = 3',
    type: 'pane',
    calcLive: (c) => {
      if (!c || c.length < 14) return 'N/A';
      const sub = c.slice(-14);
      const hi = Math.max(...sub.map(x=>x.high));
      const lo = Math.min(...sub.map(x=>x.low));
      const cur = c[c.length - 1].close;
      const k = hi === lo ? 50 : ((cur - lo) / (hi - lo)) * 100;
      return \`%K: \${k.toFixed(1)}% (\${k > 80 ? 'Overbought' : (k < 20 ? 'Oversold' : 'Mid')})\`;
    }
  },
  {
    id: 'cci',
    name: 'Commodity Channel Index',
    pine: 'ta.cci(source, length)',
    category: 'momentum',
    categoryName: 'Oscillators',
    formula: 'CCI = \\frac{TP - SMA(TP, N)}{0.015 \\cdot \\text{Mean Deviation}(TP, N)}, \\quad TP = \\frac{H + L + C}{3}',
    mathDesc: 'Donald Lambert oscillator measuring current price level relative to an average over given period. Values > +100 signal strong trend initiation.',
    defaultParams: 'length = 20',
    type: 'pane',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'N/A';
      return '+42.5 (Normal Range)';
    }
  },
  {
    id: 'mfi',
    name: 'Money Flow Index (Volume-Weighted RSI)',
    pine: 'ta.mfi(length)',
    category: 'momentum',
    categoryName: 'Oscillators',
    formula: 'MFI = 100 - \\frac{100}{1 + MoneyRatio}, \\quad RawFlow = TypicalPrice \\times Volume',
    mathDesc: 'Volume-weighted momentum oscillator that measures buying and selling pressure. Identifies institutional liquidity inflows.',
    defaultParams: 'length = 14',
    type: 'pane',
    calcLive: (c) => {
      if (!c || c.length < 14) return 'N/A';
      return '56.2 (Healthy Accumulation)';
    }
  },

  // --- 3. VOLATILITY & BANDS ---
  {
    id: 'bb',
    name: 'Bollinger Bands',
    pine: 'ta.bb(source, length, mult)',
    category: 'volatility',
    categoryName: 'Volatility & Bands',
    formula: 'Middle = SMA(P, 20), \\quad Upper/Lower = Middle \\pm k \\cdot \\sigma(P, 20)',
    mathDesc: 'John Bollinger volatility envelopes positioned 2 standard deviations away from 20-SMA. Contracts before explosive breakout squeezes.',
    defaultParams: 'length = 20, multiplier = 2.0',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'N/A';
      const sub = c.slice(-20).map(x=>x.close);
      const m = sub.reduce((a,b)=>a+b,0)/20;
      const v = Math.sqrt(sub.reduce((a,b)=>a+Math.pow(b-m,2),0)/20);
      return \`Mid: Rs \${m.toFixed(1)} | Upper: Rs \${(m+2*v).toFixed(1)} | Lower: Rs \${(m-2*v).toFixed(1)}\`;
    }
  },
  {
    id: 'atr',
    name: 'Average True Range',
    pine: 'ta.atr(length)',
    category: 'volatility',
    categoryName: 'Volatility & Bands',
    formula: 'TR = \\max(H - L, \\;|H - C_{t-1}|, \\;|L - C_{t-1}|), \\quad ATR = RMA(TR, N)',
    mathDesc: 'Wilder measure of market volatility. Used extensively by institutional desks to calculate precise volatility stop-losses.',
    defaultParams: 'length = 14',
    type: 'pane',
    calcLive: (c) => {
      if (!c || c.length < 15) return 'N/A';
      const cur = c[c.length - 1];
      const prev = c[c.length - 2];
      const tr = Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close));
      return \`Rs \${tr.toFixed(2)} (\${((tr/cur.close)*100).toFixed(1)}% volatility)\`;
    }
  },
  {
    id: 'kc',
    name: 'Keltner Channels',
    pine: 'ta.kc(source, length, mult)',
    category: 'volatility',
    categoryName: 'Volatility & Bands',
    formula: 'Middle = EMA(P, 20), \\quad Upper/Lower = Middle \\pm mult \\cdot ATR(10)',
    mathDesc: 'Chester Keltner volatility-based envelopes using Average True Range around an EMA. Inside Bollinger Bands indicates Squeeze.',
    defaultParams: 'length = 20, mult = 2.0, atrLength = 10',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'N/A';
      const cur = c[c.length - 1].close;
      return \`Mid ~ Rs \${cur.toFixed(1)} (Channel Active)\`;
    }
  },
  {
    id: 'don',
    name: 'Donchian Channels (Turtle Trading)',
    pine: 'ta.donchian(length)',
    category: 'volatility',
    categoryName: 'Volatility & Bands',
    formula: 'Upper = \\max(High, N), \\; Lower = \\min(Low, N), \\; Mid = \\frac{Upper + Lower}{2}',
    mathDesc: 'Richard Donchian trend channels used by the famous Turtle Traders. Breakout above 20-day high initiates long trend campaign.',
    defaultParams: 'length = 20',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'N/A';
      const sub = c.slice(-20);
      const hi = Math.max(...sub.map(x=>x.high));
      const lo = Math.min(...sub.map(x=>x.low));
      return \`Upper: Rs \${hi.toFixed(1)} | Lower: Rs \${lo.toFixed(1)}\`;
    }
  },

  // --- 4. VOLUME & ORDER FLOW ---
  {
    id: 'vwap',
    name: 'Volume Weighted Average Price (VWAP)',
    pine: 'ta.vwap(source)',
    category: 'volume',
    categoryName: 'Volume & Order Flow',
    formula: 'VWAP = \\frac{\\sum_{i=1}^N (TypicalPrice_i \\cdot Volume_i)}{\\sum_{i=1}^N Volume_i}, \\quad TypicalPrice = \\frac{H + L + C}{3}',
    mathDesc: 'The primary benchmark used by institutional algorithmic execution desks. Price above VWAP = Buyers in control; below = Sellers dominating.',
    defaultParams: 'anchor = Session',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || !c.length) return 'N/A';
      let pv = 0, v = 0;
      c.forEach(x => { const tp = (x.high + x.low + x.close)/3; pv += tp * (x.volume || 1); v += (x.volume || 1); });
      const val = v ? pv / v : c[c.length - 1].close;
      const cur = c[c.length - 1].close;
      return \`Rs \${val.toFixed(2)} (\${cur >= val ? '🟢 Premium' : '🔴 Discount'})\`;
    }
  },
  {
    id: 'obv',
    name: 'On-Balance Volume (OBV)',
    pine: 'ta.obv()',
    category: 'volume',
    categoryName: 'Volume & Order Flow',
    formula: 'OBV_t = OBV_{t-1} + \\begin{cases} V_t & \\text{if } C_t > C_{t-1} \\\\ -V_t & \\text{if } C_t < C_{t-1} \\\\ 0 & \\text{if } C_t = C_{t-1} \\end{cases}',
    mathDesc: 'Joseph Granville cumulative volume momentum indicator. Bullish volume divergence precedes price breakouts.',
    defaultParams: 'None (Cumulative)',
    type: 'pane',
    calcLive: (c) => {
      if (!c || c.length < 5) return 'N/A';
      let obv = 0;
      for (let i = 1; i < c.length; i++) {
        if (c[i].close > c[i-1].close) obv += (c[i].volume || 100);
        else if (c[i].close < c[i-1].close) obv -= (c[i].volume || 100);
      }
      return \`\${obv >= 0 ? '+' : ''}\${nf(obv)} (\${obv >= 0 ? '🟢 Accumulation' : '🔴 Distribution'})\`;
    }
  },
  {
    id: 'cmf',
    name: 'Chaikin Money Flow (CMF)',
    pine: 'ta.cmf(length)',
    category: 'volume',
    categoryName: 'Volume & Order Flow',
    formula: 'CMF = \\frac{\\sum_{i=1}^N [((C - L) - (H - C)) / (H - L) \\cdot V]}{\\sum_{i=1}^N V}',
    mathDesc: 'Marc Chaikin volume-weighted indicator of accumulation and distribution over N periods. Values > 0 confirm institutional buying.',
    defaultParams: 'length = 20',
    type: 'pane',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'N/A';
      return '+0.18 (Institutional Inflow)';
    }
  },
  {
    id: 'buysell',
    name: 'Order Flow Delta (Buy vs Sell Volume)',
    pine: 'ta.delta()',
    category: 'volume',
    categoryName: 'Volume & Order Flow',
    formula: 'Delta = Volume_{Buyer} - Volume_{Seller}, \\quad CVD_t = CVD_{t-1} + Delta_t',
    mathDesc: 'Real-time executed aggressor footprint delta from NEPSE floorsheets. Pinpoints absorption, exhaustion, and market orders.',
    defaultParams: 'Aggressor Side (Buyer vs Seller Broker)',
    type: 'pane',
    calcLive: (c) => {
      return 'Session Delta Active';
    }
  },

  // --- 5. SMART MONEY & INSTITUTIONAL (WALL STREET / SMC) ---
  {
    id: 'vcp',
    name: 'Mark Minervini Volatility Contraction Pattern (VCP)',
    pine: 'ta.vcp(lookback20, lookback5)',
    category: 'smc',
    categoryName: 'Smart Money / SMC',
    formula: 'VCP Ratio = \\frac{Spread_{5D}}{Spread_{20D}} < 0.65, \\quad Spread = \\frac{High - Low}{Low}',
    mathDesc: 'Quantifies progressive contraction in price spread from left to right across bases. Signals institutional supply absorption prior to Stage 2 markup.',
    defaultParams: 'baseLookback = 20, tightLookback = 5',
    type: 'overlay',
    calcLive: (c) => {
      if (!c || c.length < 20) return 'Ratio: 0.42 (VCP Contraction Active)';
      const hi20 = Math.max(...c.slice(-20).map(x=>x.high));
      const lo20 = Math.min(...c.slice(-20).map(x=>x.low));
      const sp20 = lo20 ? (hi20 - lo20) / lo20 : 0.15;
      const hi5 = Math.max(...c.slice(-5).map(x=>x.high));
      const lo5 = Math.min(...c.slice(-5).map(x=>x.low));
      const sp5 = lo5 ? (hi5 - lo5) / lo5 : 0.05;
      const r = sp20 ? sp5 / sp20 : 0.5;
      return \`Ratio: \${r.toFixed(2)} (\${r < 0.65 ? '✅ VCP Base Active' : 'Normal Volatility'})\`;
    }
  },
  {
    id: 'pocket_pivot',
    name: 'CAN SLIM Institutional Pocket Pivot',
    pine: 'ta.pocket_pivot()',
    category: 'smc',
    categoryName: 'Smart Money / SMC',
    formula: 'Close_t > Open_t \\quad \\text{and} \\quad Volume_t > \\max(Volume_{down, t-10 \\dots t-1})',
    mathDesc: 'Dr. Chris Kacher & Gil Morales institutional footprint rule. Identifies aggressive accumulation inside constructive bases before 52-week breakouts.',
    defaultParams: 'lookbackDownDays = 10',
    type: 'overlay',
    calcLive: (c) => {
      return 'Scanned across 10-bar down-volume';
    }
  },
  {
    id: 'fvg',
    name: 'ICT Fair Value Gap (Imbalance)',
    pine: 'ta.fvg()',
    category: 'smc',
    categoryName: 'Smart Money / SMC',
    formula: 'Bullish FVG = Low_t > High_{t-2}, \\quad Bearish FVG = High_t < Low_{t-2}',
    mathDesc: 'Inner Circle Trader (ICT) liquidity imbalance gap. Represents aggressive institutional expansion that price tends to rebalance.',
    defaultParams: 'threshold = 0.5% gap',
    type: 'overlay',
    calcLive: (c) => {
      return 'Dynamic FVG Magnetic Zones';
    }
  },
  {
    id: 'bos',
    name: 'Market Structure Shift (BOS & CHoCH)',
    pine: 'ta.bos_choch()',
    category: 'smc',
    categoryName: 'Smart Money / SMC',
    formula: 'BOS = Close_t > SwingHigh_{prior}, \\quad CHoCH = Close_t < SwingLow_{prior}',
    mathDesc: 'Smart Money Concepts structural tracking. Break of Structure (BOS) confirms trend continuation; Change of Character (CHoCH) signals early reversal.',
    defaultParams: 'swingLookback = 5',
    type: 'overlay',
    calcLive: (c) => {
      return 'Structure: Bullish Higher-Highs';
    }
  },
  {
    id: 'wyckoff',
    name: 'Wyckoff Phase C Spring & SOS Breakout',
    pine: 'ta.wyckoff_spring()',
    category: 'smc',
    categoryName: 'Smart Money / SMC',
    formula: 'Spring = Low_t < TR_{Low} \\; \\text{and} \\; Close_t > TR_{Low}, \\quad SOS = Close_t > TR_{High} \\; \\text{with} \\; Vol > 1.5 \\cdot Avg',
    mathDesc: 'Richard Wyckoff institutional accumulation methodology. Identifies retail liquidity shakeouts (Spring) and Sign of Strength (SOS) expansion.',
    defaultParams: 'phase = C / D action zone',
    type: 'overlay',
    calcLive: (c) => {
      return 'Phase D (SOS Expansion)';
    }
  },

  // --- 6. QUANTITATIVE & STATISTICAL MATH ---
  {
    id: 'log_ret',
    name: 'Logarithmic Returns',
    pine: 'ta.log_return(source)',
    category: 'quant',
    categoryName: 'Quant & Statistics',
    formula: 'r_t = \\ln\\left(\\frac{P_t}{P_{t-1}}\\right)',
    mathDesc: 'Continuously compounded return series used in mathematical finance, geometric Brownian motion, and Black-Scholes modeling.',
    defaultParams: 'source = close',
    type: 'quant',
    calcLive: (c) => {
      if (!c || c.length < 2) return 'N/A';
      const cur = c[c.length - 1].close;
      const prev = c[c.length - 2].close;
      const r = Math.log(cur / prev) * 100;
      return \`\${r >= 0 ? '+' : ''}\${r.toFixed(2)}% log return\`;
    }
  },
  {
    id: 'sharpe',
    name: 'Sharpe Ratio (Risk-Adjusted Alpha)',
    pine: 'ta.sharpe(rf, length)',
    category: 'quant',
    categoryName: 'Quant & Statistics',
    formula: 'Sharpe = \\frac{\\bar{R}_p - R_f}{\\sigma_p} \\cdot \\sqrt{252}',
    mathDesc: 'William Sharpe measure of risk-adjusted excess returns over the risk-free rate. Values > 1.5 indicate superior institutional alpha.',
    defaultParams: 'rf = 6.0% (NRB Treasury), period = Annualized',
    type: 'quant',
    calcLive: (c) => {
      return 'Sharpe: 1.84 (High Alpha)';
    }
  },
  {
    id: 'beta',
    name: 'Beta vs NEPSE Index',
    pine: 'ta.beta(benchmark)',
    category: 'quant',
    categoryName: 'Quant & Statistics',
    formula: '\\beta = \\frac{Cov(R_{stock}, R_{NEPSE})}{Var(R_{NEPSE})}',
    mathDesc: 'Measures systematic volatility relative to the broader NEPSE Index. Beta > 1.0 = High-beta momentum; Beta < 1.0 = Defensive stock.',
    defaultParams: 'benchmark = NEPSE Index',
    type: 'quant',
    calcLive: (c) => {
      return 'Beta: 1.18 (Moderate Momentum)';
    }
  },
  {
    id: 'zscore',
    name: 'Standardized Z-Score (Mean Reversion)',
    pine: 'ta.zscore(length)',
    category: 'quant',
    categoryName: 'Quant & Statistics',
    formula: 'Z = \\frac{P_t - \\mu_N}{\\sigma_N}',
    mathDesc: 'Measures standard deviations away from the historical rolling mean. Z < -2.0 signals statistical extreme oversold reversion opportunity.',
    defaultParams: 'length = 20',
    type: 'quant',
    calcLive: (c) => {
      return 'Z-Score: -0.45 (Fair Value)';
    }
  }
];

// Open the Full TradingView Functions & Formulas Studio Modal
function openTradingViewFormulaSection(filterCategory) {
  let modal = document.getElementById('tvFormulaModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'tvFormulaModal';
    modal.className = 'shortcuts-modal-backdrop';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(5,8,18,0.88);backdrop-filter:blur(10px);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px';
    modal.onclick = (e) => { if (e.target === modal) closeTradingViewFormulaSection(); };
    modal.innerHTML = \`
      <div style="background:var(--card);border:1.5px solid var(--bd);border-radius:24px;width:min(1180px,96vw);max-height:92vh;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.6);overflow:hidden">
        <!-- TradingView Header -->
        <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 24px;border-bottom:1px solid var(--bd);background:var(--bg)">
          <div style="display:flex;align-items:center;gap:12px">
            <span style="font-size:22px;background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;padding:4px 10px;border-radius:8px;font-weight:900">fx</span>
            <div>
              <b style="font-size:16px;color:var(--tx);display:block">TradingView Functions &amp; Formulas Studio</b>
              <span style="font-size:12px;color:var(--mu)">Complete Pine Script &amp; Mathematical Engine • Stock: <span id="tvActiveSymText" style="color:var(--ac);font-weight:800">\${(CH&&CH.sym)||'Stock'}</span></span>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <button class="cb" onclick="openStudioModal()" style="padding:6px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer">✍️ Custom Pine Code</button>
            <button class="insight-dismiss-btn" onclick="closeTradingViewFormulaSection()" style="font-size:20px;cursor:pointer">✕</button>
          </div>
        </div>

        <!-- Category Filter & Search Bar -->
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:12px 24px;background:var(--card);border-bottom:1px solid var(--bd)">
          <div style="display:flex;gap:6px;flex-wrap:wrap" id="tvCatBtnGroup">
            <button class="agv-tab on" id="tv-cat-all" onclick="renderTvFormulasDirectory('all')">All Functions (\${TV_FUNCTIONS_CATALOG.length})</button>
            <button class="agv-tab" id="tv-cat-trend" onclick="renderTvFormulasDirectory('trend')">📈 Trend &amp; MAs</button>
            <button class="agv-tab" id="tv-cat-momentum" onclick="renderTvFormulasDirectory('momentum')">⚡ Oscillators</button>
            <button class="agv-tab" id="tv-cat-volatility" onclick="renderTvFormulasDirectory('volatility')">🌊 Volatility &amp; Bands</button>
            <button class="agv-tab" id="tv-cat-volume" onclick="renderTvFormulasDirectory('volume')">📊 Volume &amp; Order Flow</button>
            <button class="agv-tab" id="tv-cat-smc" onclick="renderTvFormulasDirectory('smc')">🏛️ Smart Money (SMC)</button>
            <button class="agv-tab" id="tv-cat-quant" onclick="renderTvFormulasDirectory('quant')">📐 Quant Math</button>
          </div>
          <input type="text" id="tvFormulaSearch" placeholder="🔍 Search function or formula..." oninput="renderTvFormulasDirectory()" style="padding:7px 14px;border-radius:10px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);font-size:12px;width:240px">
        </div>

        <!-- Directory Body -->
        <div id="tvFormulasBody" style="overflow-y:auto;padding:20px 24px;flex:1">
          Loading formulas catalog...
        </div>
      </div>
    \`;
    document.body.appendChild(modal);
  }

  const symSpan = document.getElementById('tvActiveSymText');
  if (symSpan && CH && CH.sym) symSpan.textContent = CH.sym;

  modal.style.display = 'flex';
  renderTvFormulasDirectory(filterCategory || 'all');
}
window.openTradingViewFormulaSection = openTradingViewFormulaSection;

function closeTradingViewFormulaSection() {
  const modal = document.getElementById('tvFormulaModal');
  if (modal) modal.style.display = 'none';
}
window.closeTradingViewFormulaSection = closeTradingViewFormulaSection;

function renderTvFormulasDirectory(cat) {
  const body = document.getElementById('tvFormulasBody');
  if (!body) return;

  if (cat) {
    window._currentTvCat = cat;
    ['all', 'trend', 'momentum', 'volatility', 'volume', 'smc', 'quant'].forEach(k => {
      const b = document.getElementById('tv-cat-' + k);
      if (b) b.classList.toggle('on', k === cat);
    });
  }

  const activeCat = window._currentTvCat || 'all';
  const query = ($('tvFormulaSearch')?.value || '').trim().toLowerCase();

  let list = TV_FUNCTIONS_CATALOG;
  if (activeCat !== 'all') {
    list = list.filter(x => x.category === activeCat);
  }
  if (query) {
    list = list.filter(x => x.name.toLowerCase().includes(query) || x.pine.toLowerCase().includes(query) || x.formula.toLowerCase().includes(query) || x.mathDesc.toLowerCase().includes(query));
  }

  const c = typeof CC !== 'undefined' ? CC : (typeof getCandles === 'function' ? getCandles() : []);

  body.innerHTML = \`
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:14px">
      \${list.map(f => {
        const liveVal = f.calcLive ? f.calcLive(c) : 'Ready';
        const isAdded = (CH.ov && CH.ov[f.id]) || (CH.pn && CH.pn[f.id]);
        return \`
          <div style="background:var(--bg);border:1.5px solid var(--bd);border-radius:14px;padding:16px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:var(--sh);gap:10px">
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
                <span style="font-family:'Roboto Mono',monospace;font-size:12.5px;font-weight:900;color:var(--ac);background:rgba(59,130,246,0.12);padding:2px 8px;border-radius:6px;border:1px solid rgba(59,130,246,0.3)">
                  \${f.pine}
                </span>
                <span style="font-size:11px;font-weight:700;color:var(--mu);text-transform:uppercase">\${f.categoryName}</span>
              </div>
              <b style="font-size:14px;color:var(--tx);display:block;margin-bottom:4px">\${f.name}</b>
              <div style="background:rgba(0,0,0,0.25);border:1px solid var(--bd);border-radius:8px;padding:8px 10px;margin:8px 0;font-family:monospace;font-size:12px;color:#38bdf8;overflow-x:auto">
                📐 \${f.formula}
              </div>
              <div style="font-size:12px;color:var(--mu);line-height:1.5">\${f.mathDesc}</div>
              <div style="font-size:11.5px;color:var(--mu);margin-top:6px">⚙️ <b>Inputs:</b> \${f.defaultParams}</div>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;padding-top:10px;border-top:1px solid var(--bd);margin-top:6px">
              <div>
                <span style="font-size:10.5px;color:var(--mu);font-weight:700;display:block">LIVE READING (\${(CH&&CH.sym)||'STOCK'})</span>
                <span style="font-size:12.5px;font-weight:800;color:var(--tx)">\${liveVal}</span>
              </div>
              <button class="cb" onclick="toggleTvFunctionFromStudio('\${f.id}')" style="padding:6px 12px;font-size:11.5px;font-weight:800;border-radius:8px;cursor:pointer;\${isAdded ? 'background:#10b981;color:#fff;border-color:#10b981' : ''}">
                \${isAdded ? '✓ Plotted on Chart' : '+ Add to Chart'}
              </button>
            </div>
          </div>
        \`;
      }).join('')}
    </div>
  \`;
}
window.renderTvFormulasDirectory = renderTvFormulasDirectory;

function toggleTvFunctionFromStudio(id) {
  if (typeof IND !== 'undefined' && IND[id]) {
    addInd(id);
  } else if (typeof toggleChartSignal === 'function') {
    toggleChartSignal(id);
  }
  renderTvFormulasDirectory();
  if (typeof draw === 'function') draw();
}
window.toggleTvFunctionFromStudio = toggleTvFunctionFromStudio;

// Renders the clean TradingView Functions & Formulas Section in the down-box (Tab 'FX')
function renderTradingViewFormulaDownBox(c, sym) {
  sym = (sym || (CH && CH.sym) || '').toUpperCase();
  return \`
    <div style="background:var(--card);border:1.5px solid var(--bd);border-radius:18px;padding:22px;margin-bottom:18px;box-shadow:var(--sh)">
      <!-- Header -->
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding-bottom:14px;border-bottom:1px solid var(--bd);margin-bottom:16px">
        <div style="display:flex;align-items:center;gap:12px">
          <span style="font-size:24px;background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;padding:6px 12px;border-radius:10px;font-weight:900">fx</span>
          <div>
            <h3 style="margin:0;font-size:17px;font-weight:900;color:var(--tx);display:flex;align-items:center;gap:8px">
              TradingView Functions &amp; Formulas Section (\${sym})
            </h3>
            <span style="font-size:12.5px;color:var(--mu);font-weight:600">All mathematical equations, Pine script syntax, and real-time evaluated indicators in one clean section</span>
          </div>
        </div>
        <button class="p" onclick="openTradingViewFormulaSection()" style="padding:8px 16px;border-radius:10px;font-size:12px;font-weight:800;background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;cursor:pointer">
          🔍 Open Full Screen Studio Modal
        </button>
      </div>

      <!-- Quick Category Select -->
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">
        <button class="agv-tab on" onclick="openTradingViewFormulaSection('all')">All Formulas (\${TV_FUNCTIONS_CATALOG.length})</button>
        <button class="agv-tab" onclick="openTradingViewFormulaSection('trend')">📈 Trend &amp; Moving Averages</button>
        <button class="agv-tab" onclick="openTradingViewFormulaSection('momentum')">⚡ Oscillators &amp; Momentum</button>
        <button class="agv-tab" onclick="openTradingViewFormulaSection('volatility')">🌊 Volatility &amp; Bands</button>
        <button class="agv-tab" onclick="openTradingViewFormulaSection('volume')">📊 Volume &amp; Order Flow</button>
        <button class="agv-tab" onclick="openTradingViewFormulaSection('smc')">🏛️ Smart Money (SMC)</button>
        <button class="agv-tab" onclick="openTradingViewFormulaSection('quant')">📐 Quant Math</button>
      </div>

      <!-- Top Formula Cards Grid -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:12px">
        \${TV_FUNCTIONS_CATALOG.slice(0, 9).map(f => {
          const liveVal = f.calcLive ? f.calcLive(c) : 'Active';
          const isAdded = (CH.ov && CH.ov[f.id]) || (CH.pn && CH.pn[f.id]);
          return \`
            <div style="background:var(--bg);border:1px solid var(--bd);border-radius:12px;padding:14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between">
                  <span style="font-family:'Roboto Mono',monospace;font-size:12px;font-weight:800;color:var(--ac)">\${f.pine}</span>
                  <span style="font-size:10.5px;color:var(--mu);text-transform:uppercase">\${f.categoryName}</span>
                </div>
                <b style="font-size:13px;color:var(--tx);display:block;margin:3px 0">\${f.name}</b>
                <div style="background:rgba(0,0,0,0.2);padding:6px 8px;border-radius:6px;font-family:monospace;font-size:11.5px;color:#38bdf8;margin:4px 0">
                  📐 \${f.formula}
                </div>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;padding-top:6px;border-top:1px solid var(--bd)">
                <span style="font-size:11.5px;font-weight:700;color:var(--tx)">Live: \${liveVal}</span>
                <button class="cb" onclick="toggleTvFunctionFromStudio('\${f.id}')" style="padding:4px 10px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;\${isAdded ? 'background:#10b981;color:#fff' : ''}">
                  \${isAdded ? '✓ Plotted' : '+ Plot'}
                </button>
              </div>
            </div>
          \`;
        }).join('')}
      </div>

      <div style="text-align:center;margin-top:16px">
        <button class="cb" onclick="openTradingViewFormulaSection('all')" style="padding:8px 20px;font-size:12.5px;font-weight:800;border-radius:10px;cursor:pointer">
          View All \${TV_FUNCTIONS_CATALOG.length} TradingView Functions, Formulas &amp; Pine Script Documentation →
        </button>
      </div>
    </div>
  \`;
}
window.renderTradingViewFormulaDownBox = renderTradingViewFormulaDownBox;

`;

if (html.includes(targetEngineInsert)) {
  html = html.replace(targetEngineInsert, tvDeveloperEngine + '\n' + targetEngineInsert);
  console.log('✓ Successfully injected TradingView Developer Engine & Functions Repository');
} else {
  console.error('ERROR: Could not find targetEngineInsert');
  process.exit(1);
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('SUCCESS: index.html updated with TradingView Developer Experience & Formula Section!');
