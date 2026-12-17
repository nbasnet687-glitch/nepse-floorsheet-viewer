const fs = require('fs');

const path = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(path, 'utf8');

// 1. Add chartThemePopover in DOM if not present
if (!html.includes('id="chartThemePopover"')) {
  html = html.replace(
    '<div id="displayPopover" class="tv-popover" style="display:none"></div>',
    '<div id="displayPopover" class="tv-popover" style="display:none"></div>\n<div id="chartThemePopover" class="tv-popover" style="display:none"></div>'
  );
  console.log('Added chartThemePopover into DOM');
}

// 2. Add chartThemeBtn in ui()
const targetDisplayBtn = `  // 5. Display & Scale Settings Dropdown Button
  const displayBtn = \`<button id="btnDisplayMenu" class="tv-btn" onclick="toggleDisplayMenu(event)" title="Display & Scale Settings" style="font-weight:800;border-radius:8px">
    <span>⚙️</span> <span>Display ▾</span>
  </button>\`;`;

const replacementDisplayBtn = `  // 5. Display & Scale Settings Dropdown Button
  const displayBtn = \`<button id="btnDisplayMenu" class="tv-btn" onclick="toggleDisplayMenu(event)" title="Display & Scale Settings" style="font-weight:800;border-radius:8px">
    <span>⚙️</span> <span>Display ▾</span>
  </button>\`;

  // 5.5 Dedicated Chart Theme Dropdown Button
  const curChThemeKey = (CH && CH.chartTheme && CH.chartTheme !== 'auto') ? CH.chartTheme : (document.documentElement.dataset.theme || 'nanobana');
  const curChThemeObj = THEMES[curChThemeKey] || THEMES.nanobana;
  const isCustomTheme = (CH && CH.chartTheme && CH.chartTheme !== 'auto');
  const chartThemeLabel = isCustomTheme ? (curChThemeObj.n.split(' ')[1] || 'Theme') : 'Theme';
  const chartThemeBtn = \`<button id="btnChartThemeMenu" class="tv-btn \${isCustomTheme ? 'on' : ''}" onclick="toggleChartThemeMenu(event)" title="Chart Theme &amp; Color Palette" style="font-weight:800;border-radius:8px">
    <span class="theme-swatch-circle" style="width:11px;height:11px;background:linear-gradient(135deg,\${curChThemeObj.sw[0]},\${curChThemeObj.sw[1]});display:inline-block"></span>
    <span>🎨 \${chartThemeLabel} ▾</span>
  </button>\`;`;

if (html.includes(targetDisplayBtn)) {
  html = html.replace(targetDisplayBtn, replacementDisplayBtn);
  // Also add chartThemeBtn into tools.innerHTML
  html = html.replace(
    'displayBtn + divider +',
    'displayBtn + chartThemeBtn + divider +'
  );
  console.log('Added chartThemeBtn into ui() and toolbar DOM');
} else {
  console.log('targetDisplayBtn pattern not matched, searching...');
}

fs.writeFileSync(path, html, 'utf8');
console.log('Saved index.html');
