const fs = require('fs');
const f = fs.readFileSync('floorsheet_viewer.html', 'utf8');

// Extract TV_FUNCTIONS_CATALOG
const catStart = f.indexOf('const TV_FUNCTIONS_CATALOG = [');
const catEnd = f.indexOf('];', catStart) + 2;
const catCode = f.slice(catStart, catEnd);
eval(catCode.replace('const TV_FUNCTIONS_CATALOG', 'global.TV_FUNCTIONS_CATALOG'));

// Extract IND keys
const indStart = f.indexOf('const IND={');
const indEnd = f.indexOf('/* ===== CUSTOM INDICATOR STUDIO REGISTRATION & STORAGE ===== */');
const indChunk = f.slice(indStart, indEnd);
const indKeys = [...indChunk.matchAll(/^\s*([a-zA-Z0-9_]+)\s*:\s*\{/gm)].map(m => m[1]);

console.log('Catalog items count:', TV_FUNCTIONS_CATALOG.length);
console.log('Catalog IDs:', TV_FUNCTIONS_CATALOG.map(x => x.id));
console.log('IND keys count:', indKeys.length);

const missingInInd = TV_FUNCTIONS_CATALOG.filter(x => !indKeys.includes(x.id));
console.log('Missing in IND:', missingInInd.map(x => x.id + ' (' + x.loc + ')'));
