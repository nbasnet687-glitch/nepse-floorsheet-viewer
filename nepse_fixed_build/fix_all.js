/**
 * fix_all.js
 * Automatically verifies and synchronizes index.html & floorsheet_viewer.html
 */
'use strict';

const fs = require('fs');
const path = require('path');

const TARGET_FILES = [
  path.join(__dirname, 'index.html'),
  path.join(__dirname, 'floorsheet_viewer.html')
];

TARGET_FILES.forEach(filePath => {
  if (!fs.existsSync(filePath)) return;
  let html = fs.readFileSync(filePath, 'utf8');
  let fixes = 0;

  if (html.includes('const orig$ = window.$ || (id => document.getElementById(id));') && !html.includes('window.$ = window.$ || orig$;')) {
    html = html.replace(
      'const orig$ = window.$ || (id => document.getElementById(id));',
      'const orig$ = window.$ || (id => document.getElementById(id));\n  window.$ = window.$ || orig$;'
    );
    fixes++;
  }

  if (html.includes("onclick=\"pnlExplain($('pnl-sym').value)\"")) {
    html = html.replace(
      "onclick=\"pnlExplain($('pnl-sym').value)\"",
      "onclick=\"pnlExplain($('pnl-tab-sym').value)\""
    );
    fixes++;
  }

  if (html.includes('Property Wiard')) {
    html = html.replace(/Property Wiard/g, 'Property Wizard');
    fixes++;
  }

  fs.writeFileSync(filePath, html, 'utf8');
  console.log(`✅ Checked ${path.basename(filePath)} (${fixes} fixes applied)`);
});
