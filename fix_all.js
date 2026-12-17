/**
 * fix_all.js
 * Run with: node fix_all.js
 * Automatically repairs all HTML, CSS, DOM ID, and JS bugs in index.html & floorsheet_viewer.html
 */
'use strict';

const fs = require('fs');
const path = require('path');

const TARGET_FILES = [
  path.join(__dirname, 'index.html'),
  path.join(__dirname, 'floorsheet_viewer.html'),
  'C:/Users/nbasn/Desktop/floorsheet_viewer.html',
  'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html'
];

function repairHtmlFile(filePath) {
  if (!fs.existsSync(filePath)) return false;
  let html = fs.readFileSync(filePath, 'utf8');
  let fixes = 0;

  // 1. Ensure window.$ is defined globally in the head self-healing script
  if (html.includes('const orig$ = window.$ || (id => document.getElementById(id));') && !html.includes('window.$ = window.$ || orig$;')) {
    html = html.replace(
      'const orig$ = window.$ || (id => document.getElementById(id));',
      'const orig$ = window.$ || (id => document.getElementById(id));\n  window.$ = window.$ || orig$;'
    );
    fixes++;
  }

  // 2. Remove duplicate <meta name="viewport" content="width=device-width,initial-scale=1">
  const dupViewport = '<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>';
  const dupViewportCRLF = '<meta name="viewport" content="width=device-width,initial-scale=1">\r\n<title>';
  if (html.includes(dupViewport)) {
    html = html.replace(dupViewport, '<title>');
    fixes++;
  } else if (html.includes(dupViewportCRLF)) {
    html = html.replace(dupViewportCRLF, '<title>');
    fixes++;
  }

  // 3. Fix invalid nested body selector: body.mobile-mode body::before -> body.mobile-mode::before
  if (html.includes('body.mobile-mode body::before, body.mobile-mode body::after')) {
    html = html.replace(
      /body\.mobile-mode body::before,\s*body\.mobile-mode body::after/g,
      'body.mobile-mode::before, body.mobile-mode::after'
    );
    fixes++;
  }

  // 4. Add missing @keyframes fade if not present
  if (html.includes('animation:fade') && !html.includes('@keyframes fade')) {
    html = html.replace(
      '@keyframes rise{',
      '@keyframes fade{from{opacity:0}to{opacity:1}}\n@keyframes rise{'
    );
    fixes++;
  }

  // 5. Fix class="agv-chip" typo -> class="ag-chip"
  if (html.includes('class="agv-chip"')) {
    html = html.replace(/class="agv-chip"/g, 'class="ag-chip"');
    fixes++;
  }

  // 6. Fix P&L Explainer button ID reference: pnlExplain($('pnl-sym').value) -> pnlExplain($('pnl-tab-sym').value)
  if (html.includes("onclick=\"pnlExplain($('pnl-sym').value)\"")) {
    html = html.replace(
      "onclick=\"pnlExplain($('pnl-sym').value)\"",
      "onclick=\"pnlExplain($('pnl-tab-sym').value)\""
    );
    fixes++;
  }

  // 7. Fix unescaped literal newlines inside .join('\n')
  const brokenJoinRegex = /\.join\('[\r\n]+'\)/g;
  if (brokenJoinRegex.test(html)) {
    html = html.replace(brokenJoinRegex, ".join('\\n')");
    fixes++;
  }

  // 8. Guard CH reference in applyTheme
  if (html.includes("if(CH&&$('cm').style.display==='flex')draw();")) {
    html = html.replace(
      "if(CH&&$('cm').style.display==='flex')draw();",
      "if(typeof CH!=='undefined'&&CH&&$('cm')&&($('cm').classList.contains('open')||$('cm').style.display==='flex'))draw();"
    );
    fixes++;
  }

  // 9. Fix broken duplicate dark theme styles
  const brokenDarkTheme = /:root\[data-theme=dark\]\{[\s\S]*?--onac:\s*#ffffff;\s*--bg:#000000[\s\S]*?color-scheme:dark\}/;
  if (brokenDarkTheme.test(html)) {
    html = html.replace(
      brokenDarkTheme,
      `:root[data-theme=dark]{
  --bg: #0a0b0d;
  --surface-1: #12141a;
  --surface-2: #1a1d25;
  --border: rgba(255,255,255,0.09);
  --text: #eef0f4;
  --text-muted: #a3a9b6;
  --card: #12141a;
  --bd: rgba(255,255,255,0.09);
  --tx: #eef0f4;
  --mu: #a3a9b6;
  --ac: #10b981;
  --ac2: #059669;
  --onac: #ffffff;
  --sh: 0 8px 30px rgba(0,0,0,0.7);
  --b1: #4b5563;
  --b2: #27272a;
  --bu: #f5f5f5;
  --but: #000000;
  --be: transparent;
  --bet: #f5f5f5;
  --bek: #f5f5f5;
  --pos: #10b981;
  --neg: #ef4444;
  color-scheme: dark;
}`
    );
    fixes++;
  }

  // 10. Replace Property Wiard typo with Property Wizard
  if (html.includes('Property Wiard')) {
    html = html.replace(/Property Wiard/g, 'Property Wizard');
    fixes++;
  }

  // 11. Ensure SheetJS is properly closed if truncated at end of script
  if (html.includes('var XLSX={};') && !html.includes('</script>\n</body>')) {
    html = html.replace(/<script>\s*var XLSX=\{\};[\s\S]*?<\/html>/,
      `<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>\n</body>\n</html>`
    );
    fixes++;
  }

  fs.writeFileSync(filePath, html, 'utf8');
  console.log(`✅ Repaired ${filePath} (${fixes} fixes applied)`);
  return true;
}

const uniquePaths = [...new Set(TARGET_FILES.map(p => path.resolve(p)))];
uniquePaths.forEach(repairHtmlFile);

// Synchronize floorsheet_viewer.html (which has the Remix TopBar & Sidebar) with index.html
const primary = uniquePaths.find(p => p.endsWith('floorsheet_viewer.html') && fs.existsSync(p));
const indexFile = uniquePaths.find(p => p.endsWith('index.html') && fs.existsSync(p));
if (primary && indexFile && primary !== indexFile) {
  const pContent = fs.readFileSync(primary, 'utf8');
  const iContent = fs.readFileSync(indexFile, 'utf8');
  // Copy the fuller file (with Remix TopBar + full script) to keep both identical
  if (pContent.length >= iContent.length && pContent.includes('remixTopBar')) {
    fs.writeFileSync(indexFile, pContent, 'utf8');
    console.log('🔄 Synchronized floorsheet_viewer.html -> index.html');
  } else if (iContent.includes('remixTopBar')) {
    fs.writeFileSync(primary, iContent, 'utf8');
    console.log('🔄 Synchronized index.html -> floorsheet_viewer.html');
  }
}
