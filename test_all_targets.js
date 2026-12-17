const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

const targetAgFilterButtons = `<button class="p on" id="ag-btn-all" onclick="agFilterView('all')">All Signals</button>`;
console.log('targetAgFilterButtons exists:', html.includes(targetAgFilterButtons));

const targetBeforeSetSigTab = `function setSigTab(t){
  CH.stab=t;`;
console.log('targetBeforeSetSigTab exists:', html.includes(targetBeforeSetSigTab));
