const fs = require('fs');
const p = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets';
if (fs.existsSync(p)) {
  const files = fs.readdirSync(p);
  console.log('Files in NEPSE_Floorsheets:', files);
} else {
  console.log('Path does not exist:', p);
}
