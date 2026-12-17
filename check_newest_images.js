const fs = require('fs');
const brainDir = 'C:\\Users\\nbasn\\.gemini\\antigravity\\brain\\ec2eb82c-753e-4de7-a392-09c9bcb3549e\\.user_uploaded';
const files = fs.readdirSync(brainDir).map(f => {
  const stat = fs.statSync(brainDir + '\\' + f);
  return { name: f, mtime: stat.mtimeMs, size: stat.size };
}).sort((a,b) => b.mtime - a.mtime);

console.log('Top 10 newest uploaded files:');
console.log(files.slice(0, 10));
