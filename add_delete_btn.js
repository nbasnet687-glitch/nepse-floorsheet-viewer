const fs = require('fs');
const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

const targetBtn = `('<button class="cb" onclick="event.stopPropagation();selectSessionDateFromPopover(\\'' + k + '\\', true)" style="padding:5px 10px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;pointer-events:auto !important" title="Open floorsheet table for ' + k + '">📂 Open</button>')) +
      '</div>' +
    '</div>';`;

const replaceBtn = `('<button class="cb" onclick="event.stopPropagation();selectSessionDateFromPopover(\\'' + k + '\\', true)" style="padding:5px 10px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;pointer-events:auto !important" title="Open floorsheet table for ' + k + '">📂 Open</button>' +
           '<button class="cb" onclick="event.stopPropagation();deleteUploadedSessionDate(\\'' + k + '\\')" style="padding:5px 8px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;color:#ef4444;border-color:rgba(239,68,68,0.3)" title="Delete session ' + k + '">🗑️</button>')) +
      '</div>' +
    '</div>';`;

if (html.includes(targetBtn)) {
  html = html.replace(targetBtn, replaceBtn);
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('✓ Successfully added delete button to each date in popover!');
} else {
  console.error('ERROR: targetBtn not found!');
  process.exit(1);
}
