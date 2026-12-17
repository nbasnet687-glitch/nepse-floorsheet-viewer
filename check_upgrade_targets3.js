const fs = require('fs');
const content = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\apply_wall_street_upgrade.js', 'utf8');

const idx = content.indexOf('targetAgFilterButtons =');
console.log(content.substring(idx, idx + 600));
