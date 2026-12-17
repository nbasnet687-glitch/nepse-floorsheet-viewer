const fs = require('fs');
const files = fs.readdirSync('.').filter(f => f.endsWith('.js'));
for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes('topbarDateDropdownBtn') || content.includes('remixActiveDateBadge')) {
    console.log(file);
    const lines = content.split('\n');
    lines.forEach((l, i) => {
      if (l.includes('remixActiveDateBadge') || l.includes('topbarDateDropdownBtn') || l.includes('topbar-cal-icon')) {
        console.log(`  ${i+1}: ${l.trim()}`);
      }
    });
  }
}
