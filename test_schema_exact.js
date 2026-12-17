const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const expected = [
  'contractId',
  'stockSymbol',
  'buyerMemberId',
  'sellerMemberId',
  'contractQuantity',
  'contractRate',
  'contractAmount',
  'businessDate',
  'tradeBookId',
  'stockId',
  'buyerBrokerName',
  'sellerBrokerName',
  'tradeTime',
  'securityName'
];

const idx = html.indexOf("const cols=['contractId'");
console.log('Found cols array definition:', idx !== -1);
if (idx !== -1) {
  const line = html.slice(idx, idx + 250);
  console.log('Snippet:', line);
  const matchCols = line.match(/'([^']+)'/g).map(s => s.replace(/'/g, ''));
  console.log('Columns match exact 14 columns?', JSON.stringify(matchCols) === JSON.stringify(expected));
}
