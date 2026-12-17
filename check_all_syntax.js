const fs = require('fs');
const vm = require('vm');
const path = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
const html = fs.readFileSync(path, 'utf8');

const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
let match;
let idx = 0;
while ((match = scriptRegex.exec(html)) !== null) {
  idx++;
  const code = match[1];
  if (!code || !code.trim()) continue;
  try {
    new vm.Script(code, { filename: `script_${idx}` });
  } catch (err) {
    console.log(`Syntax error in script #${idx}:`, err.message);
    const lines = code.split('\n');
    const m = err.stack ? err.stack.match(/script_\d+:(\d+)/) : null;
    if (m) {
      const line = parseInt(m[1], 10);
      console.log('Around line', line);
      console.log(lines.slice(Math.max(0, line - 4), line + 3).join('\n'));
    }
  }
}
console.log('Finished checking scripts! Total checked:', idx);
