const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
const html = fs.readFileSync(indexPath, 'utf8');

console.log('--- Checking insertion points ---');
console.log('has ui() function:', html.includes('function ui(){'));
console.log('has btnSigMenu in ui():', html.includes('id="btnSigMenu"'));
console.log('has renderSig function:', html.includes('function renderSig('));
console.log('has t===\'WS\' branch in renderSig:', html.includes("if(t==='WS'){"));
console.log('has targetBeforeSetSigTab:', html.includes('function setSigTab(t){'));
