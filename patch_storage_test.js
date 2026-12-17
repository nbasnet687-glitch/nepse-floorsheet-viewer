const fs = require('fs');
let code = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/inspect_broker_storage.js', 'utf8');
code = code.replace("console.log('BROKER DATA INSPECTION:\\n', JSON.stringify(JSON.parse(res.result.value), null, 2));", "console.log('RES:', res);");
fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/inspect_broker_storage.js', code);
