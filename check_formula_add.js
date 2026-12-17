const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Find TV_FUNCTIONS_CATALOG and openTradingViewFormulaSection
const idx = html.indexOf('TV_FUNCTIONS_CATALOG');
console.log('TV_FUNCTIONS_CATALOG at:', idx);

// Search for functions that add indicator to chart from the formula modal
const regex = /(applyFormulaToChart|addFunctionToChart|addIndicatorToChart|toggleFormulaOverlay|openTradingViewFormulaSection)[\s\S]{0,300}/gi;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('--- Match ---');
  console.log(m[0]);
}
