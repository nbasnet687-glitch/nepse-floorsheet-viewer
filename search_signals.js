const fs = require('fs');

function searchFile(filename) {
  try {
    const code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/' + filename, 'utf8');
    const idx = code.indexOf('Market Profile');
    if (idx !== -1) {
      console.log('=== Found in', filename, '===');
      console.log(code.substring(idx - 200, idx + 800));
    }
  } catch(e) {}
}

searchFile('apply_click_to_reflect_fix.js');
searchFile('update_chart_fixes.js');
searchFile('apply_master_upgrade.js');
