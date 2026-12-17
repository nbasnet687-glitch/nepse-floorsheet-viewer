const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

console.log('--- Checking HTML5 Structure ---');
console.log('First 500 chars:');
console.log(html.substring(0, 500));

const deprecated = ['<center', '</center>', '<font', '</font>', 'bgcolor=', 'align="center"', 'border="0"', '<marquee', '<blink'];
deprecated.forEach(tag => {
  let count = 0;
  let idx = 0;
  while ((idx = html.indexOf(tag, idx)) !== -1) { count++; idx += tag.length; }
  console.log(`Deprecated ${tag}: ${count}`);
});
