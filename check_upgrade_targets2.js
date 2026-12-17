const fs = require('fs');
const content = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\apply_wall_street_upgrade.js', 'utf8');

console.log(content.substring(3000, 7000));
