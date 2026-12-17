const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /function setTheme[\s\S]{0,800}/g;
let m = regex.exec(html);
if (m) {
  console.log('setTheme function:');
  console.log(m[0]);
}

// Check chart theme handling
const chartThemeRegex = /(chartTheme|chart_theme|tvTheme|themeChart|mc\.getContext)[\s\S]{0,300}/gi;
let m2;
while ((m2 = chartThemeRegex.exec(html)) !== null) {
  console.log('--- Chart Theme JS ---');
  console.log(m2[0].slice(0, 200));
}
