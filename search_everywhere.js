const fs = require('fs');
const path = require('path');

function searchDir(dir, terms) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir);
  for (const f of files) {
    const full = path.join(dir, f);
    try {
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        if (!f.includes('node_modules') && !f.includes('.git')) {
          searchDir(full, terms);
        }
      } else if (f.endsWith('.json') || f.endsWith('.js') || f.endsWith('.html') || f.endsWith('.tsv') || f.endsWith('.csv')) {
        const text = fs.readFileSync(full, 'utf8');
        for (const t of terms) {
          if (text.includes(t)) {
            console.log(`Found '${t}' in ${full}`);
          }
        }
      }
    } catch(e){}
  }
}

searchDir('C:/Users/nbasn/Desktop', ['311.76', '371.83', '372.17', '85,84,98,177', '858498177']);
