const fs = require('fs');

const nov4 = JSON.parse(fs.readFileSync('nov4_clean_stocks.json', 'utf8'));
const sghc4 = nov4.find(s => s.sym === 'SGHC');
console.log('Nov 4 SGHC:', sghc4);

const gcil4 = nov4.find(s => s.sym === 'GCIL');
console.log('Nov 4 GCIL:', gcil4);
