const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /topbarDateDropdownBtn[\s\S]{0,300}/g;
let m;
while ((m = regex.exec(html)) !== null) {
  console.log('--- MATCH ---');
  console.log(m[0]);
}

// Also check where topbarDateDropdownBtn is modified in JS
const jsRegex = /[a-zA-Z0-9_.]*(topbarDateDropdownBtn|topbarDateDisplay|topbarDateText)[\s\S]{0,200}/g;
let m2;
while ((m2 = jsRegex.exec(html)) !== null) {
  console.log('--- JS MATCH ---');
  console.log(m2[0]);
}
