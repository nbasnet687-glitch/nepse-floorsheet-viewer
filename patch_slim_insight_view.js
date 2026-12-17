const fs = require('fs');

let html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const targetStr = `function updateSlimInsightBanner(countGainers, countLosers, countNeutral, totalTurnover) {
  const banner = $('slimInsightBanner');
  const icon = $('slimInsightIcon');
  const txt = $('slimInsightText');
  if (!banner || !icon || !txt) return;

  try {`;

const replaceStr = `function updateSlimInsightBanner(countGainers, countLosers, countNeutral, totalTurnover) {
  const banner = $('slimInsightBanner');
  const icon = $('slimInsightIcon');
  const txt = $('slimInsightText');
  if (!banner || !icon || !txt) return;

  if (view !== 'stocks') {
    banner.style.display = 'none';
    return;
  }

  try {`;

if (!html.includes(targetStr)) {
  console.error('Target not found');
  process.exit(1);
}

html = html.replace(targetStr, replaceStr);
fs.writeFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', html, 'utf8');
console.log('✓ Successfully patched updateSlimInsightBanner view check!');
