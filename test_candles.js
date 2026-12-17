const fs = require('fs');

// Create test file to check indicator calculation on sample candles
const sampleCandles = [];
let base = 500;
for (let i = 0; i < 60; i++) {
  const open = base + Math.sin(i / 5) * 20;
  const close = open + (i % 2 === 0 ? 5 : -4);
  const high = Math.max(open, close) + 4;
  const low = Math.min(open, close) - 4;
  const volume = 10000 + Math.floor(Math.random() * 8000);
  sampleCandles.push({ time: '2026-09-' + String(i + 1).padStart(2, '0'), open, high, low, close, volume });
  base = close;
}

console.log('Generated', sampleCandles.length, 'sample candles.');
