const fs = require('fs');
const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/apply_click_to_reflect_fix.js', 'utf8');
console.log('apply_click_to_reflect_fix.js length:', code.length);
console.log(code.substring(0, 2000));
