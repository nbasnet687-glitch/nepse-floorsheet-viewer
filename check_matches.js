const fs = require('fs');

['functions/api/floorsheet/sync.js', 'uploads/sync/sess.json', 'nov3_nov4_cache.json'].forEach(f => {
  const c = fs.readFileSync(f, 'utf8');
  console.log(f, 'has 2026-11-05:', c.includes('2026-11-05'), '4702:', c.includes('4702'), '4630:', c.includes('4630'));
});
