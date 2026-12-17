const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const indStart = html.indexOf('const IND={');
const indEnd = html.indexOf('/* ===== CUSTOM INDICATOR STUDIO REGISTRATION & STORAGE ===== */');
const indBlock = html.substring(indStart, indEnd);

// Parse all keys and their descriptions from IND
const indEntries = [];
const lines = indBlock.split('\n');
let currentKey = null;
let currentObj = null;

const keyRegex = /^\s*([a-zA-Z0-9_]+)\s*:\s*\{/;
lines.forEach(line => {
  const m = keyRegex.exec(line);
  if (m) {
    const key = m[1];
    const nMatch = line.match(/n:\s*['"]([^'"]+)['"]/);
    const ovMatch = line.match(/ov:\s*([0-9]+)/);
    const pMatch = line.match(/p:\s*\[([^\]]*)\]/);
    indEntries.push({
      key,
      name: nMatch ? nMatch[1] : key,
      isOverlay: !!ovMatch,
      params: pMatch ? pMatch[1].trim() : ''
    });
  }
});

console.log('Total parsed indicators from IND:', indEntries.length);
console.log(indEntries.slice(0, 15));
