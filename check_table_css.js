const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

const regex = /(\.enhanced-table|\.col-turnover|\.col-vwap|table#t|#tw)[\s\S]*?\{[\s\S]*?\}/gi;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('--- CSS MATCH ---');
  console.log(m[0]);
}
