const fs = require('fs');

console.log('Testing Wall Street Terminal Code assembly...');
// Read index.html to check for variable naming conflicts
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const conflictCheck = [
  'wallStreetPanel',
  'calcWallStreetAlpha',
  'updateWsPositionSizer',
  'openWallStreetTerminalModal',
  'closeWallStreetTerminalModal',
  'renderWallStreetTerminalContent'
];

conflictCheck.forEach(fn => {
  console.log(`${fn} exists in index.html:`, html.includes(`function ${fn}`));
});
