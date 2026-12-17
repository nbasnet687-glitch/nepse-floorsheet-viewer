const fs = require('fs');
const path = require('path');

function searchAll(dir) {
  if (!fs.existsSync(dir)) return [];
  const res = [];
  try {
    const list = fs.readdirSync(dir);
    for (const f of list) {
      if (f.includes('2026-11-04') || f.includes('20261104')) res.push(path.join(dir, f));
    }
  } catch(e){}
  return res;
}

console.log('Docs:', searchAll('C:/Users/nbasn/Documents/NEPSE_Floorsheets'));
console.log('Desktop:', searchAll('C:/Users/nbasn/Desktop'));
console.log('Downloads:', searchAll('C:/Users/nbasn/Downloads'));
console.log('Viewer:', searchAll('C:/Users/nbasn/Desktop/floorsheet-viewer'));
