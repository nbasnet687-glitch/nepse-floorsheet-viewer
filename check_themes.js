const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

// Find theme definitions in CSS
const themeMatches = html.match(/:root\[data-theme=[^\]]+\]/g);
console.log('Unique themes in CSS:', Array.from(new Set(themeMatches || [])));

// Find theme switcher JS or HTML
const themeSwitcherRegex = /(function set(?:Theme|ChartTheme)|function cycleTheme|THEMES\s*=|theme-select|data-theme)[\s\S]{0,250}/gi;
let m;
let count = 0;
while ((m = themeSwitcherRegex.exec(html)) !== null && count < 10) {
  console.log('--- Theme JS match ---');
  console.log(m[0].slice(0, 180));
  count++;
}
