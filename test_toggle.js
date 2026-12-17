const fs = require('fs');

// Load index.html and evaluate the chart/indicators in a VM context
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('Script loaded. Checking addInd and toggleTvFunctionFromStudio definitions...');
const fn1 = html.match(/function toggleTvFunctionFromStudio[\s\S]{0,300}/);
console.log('toggleTvFunctionFromStudio:', fn1 ? fn1[0] : 'missing');

const fn2 = html.match(/function addInd[\s\S]{0,250}/);
console.log('addInd:', fn2 ? fn2[0] : 'missing');
