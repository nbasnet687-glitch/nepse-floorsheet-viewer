const fs = require('fs');

const workerPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js';
let code = fs.readFileSync(workerPath, 'utf8');

code = code.replace(/dates\.length\s*\?\s*dates\[dates\.length\s*-\s*1\]\s*:\s*["']2026-10-26["']/g, 'dates.length ? dates[dates.length - 1] : "2026-11-04"');
code = code.replace(/dates:\s*dates\.length\s*\?\s*dates\s*:\s*\[["']2026-10-26["']\]/g, 'dates: dates.length ? dates : ["2026-11-04", "2026-11-03"]');
code = code.replace(/dates:\s*\[["']2026-10-26["']\]/g, 'dates: ["2026-11-04", "2026-11-03"]');

fs.writeFileSync(workerPath, code, 'utf8');
console.log('✓ Cleaned _worker.js default fallback dates');
