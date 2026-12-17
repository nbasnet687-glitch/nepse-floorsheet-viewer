const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Find IND definition
const idx = html.indexOf('const IND=');
if (idx !== -1) {
  console.log('const IND= found at:', idx);
  console.log(html.slice(idx, idx + 1000));
} else {
  const idx2 = html.indexOf('IND=');
  console.log('IND= found at:', idx2);
  console.log(html.slice(idx2, idx2 + 1000));
}

// Find addInd definition
const idxAddInd = html.indexOf('function addInd(');
console.log('addInd at:', idxAddInd);
if (idxAddInd !== -1) {
  console.log(html.slice(idxAddInd, idxAddInd + 800));
}

// Find all IDs in TV_FUNCTIONS_CATALOG
const catalogMatches = html.match(/id:\s*['"]([a-zA-Z0-9_-]+)['"]/g);
console.log('Catalog IDs (first 30):', catalogMatches ? catalogMatches.slice(0, 30) : []);
