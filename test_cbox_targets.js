const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

const targetCbox = `<div id="sbar"></div><div class="tools" id="tools"></div><div id="chips"></div><div id="cscan"`;
console.log('targetCbox found:', html.includes(targetCbox));

const targetPanes = `<div id="mc"></div><div id="panes"></div><div id="sg"></div>`;
console.log('targetPanes found:', html.includes(targetPanes));
