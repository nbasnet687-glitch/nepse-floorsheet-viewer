const fs = require('fs');
const f = fs.readFileSync('floorsheet_viewer.html', 'utf8');

// Extract TV_FUNCTIONS_CATALOG IDs
const catStart = f.indexOf('const TV_FUNCTIONS_CATALOG = [');
const catEnd = f.indexOf('];', catStart) + 2;
const catChunk = f.slice(catStart, catEnd);
const catalogIds = [...catChunk.matchAll(/id\s*:\s*['"]([a-zA-Z0-9_]+)['"]/g)].map(m => m[1]);

// Extract IND keys
const indStart = f.indexOf('const IND={');
const indEnd = f.indexOf('/* ===== CUSTOM INDICATOR STUDIO REGISTRATION & STORAGE ===== */');
const indChunk = f.slice(indStart, indEnd);
const indKeys = [...indChunk.matchAll(/^\s*([a-zA-Z0-9_]+)\s*:\s*\{/gm)].map(m => m[1]);

console.log('Catalog items count:', catalogIds.length);
console.log('Catalog IDs:', catalogIds);
console.log('IND keys count:', indKeys.length);

const missingInInd = catalogIds.filter(id => !indKeys.includes(id));
console.log('Missing in IND:', missingInInd);
