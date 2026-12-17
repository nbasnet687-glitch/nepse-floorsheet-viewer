const fs = require('fs');

const workerPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js';
const content = fs.readFileSync(workerPath, 'utf8');

const routes = [...content.matchAll(/pathname\.startsWith\(['"]([^'"]+)['"]\)|pathname === ['"]([^'"]+)['"]/g)];
routes.forEach(r => console.log('Route in worker:', r[1] || r[2]));
