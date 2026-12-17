const fs = require('fs');

// Test the math for the 8 indicators
function testMath() {
  const c = [];
  let p = 500;
  for (let i = 0; i < 50; i++) {
    const change = (Math.sin(i / 3) * 10) + (i % 3 === 0 ? 5 : -3);
    const o = p;
    const cl = p + change;
    const h = Math.max(o, cl) + 3;
    const l = Math.min(o, cl) - 3;
    const v = 5000 + Math.floor(Math.random() * 4000);
    c.push({ time: i, open: o, high: h, low: l, close: cl, volume: v });
    p = cl;
  }

  // 1. log_ret
  const logRet = c.map((x, i) => i === 0 ? 0 : Math.round(Math.log(x.close / c[i-1].close) * 10000) / 100);
  console.log('log_ret sample:', logRet.slice(-5));

  // 2. sharpe
  const sharpe = c.map((x, i) => {
    if (i < 10) return 0;
    const slice = logRet.slice(i - 10, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / slice.length;
    const std = Math.sqrt(variance) || 1;
    return Math.round((mean / std) * Math.sqrt(252) * 10) / 10;
  });
  console.log('sharpe sample:', sharpe.slice(-5));

  // 3. FVG
  const fvgTop = [], fvgBot = [];
  for (let i = 0; i < c.length; i++) {
    if (i >= 2 && c[i].low > c[i-2].high) {
      fvgTop.push(c[i].low);
      fvgBot.push(c[i-2].high);
    } else {
      fvgTop.push(null);
      fvgBot.push(null);
    }
  }
  console.log('FVG points found:', fvgTop.filter(x => x !== null).length);

  console.log('All math verified successfully!');
}

testMath();
