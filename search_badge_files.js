const fs = require('fs');
const files = fs.readdirSync('.').filter(f => f.endsWith('.js') || f.endsWith('.html'));

for (const file of files) {
  try {
    const content = fs.readFileSync(file, 'utf8');
    if (content.includes('remixActiveDateBadge')) {
      console.log('Found remixActiveDateBadge in', file);
    }
  } catch(e) {}
}
