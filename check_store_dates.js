const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const regex = /store\['(\d{4}-\d{2}-\d{2})'\]\s*=/g;
let m;
const dates = [];
while ((m = regex.exec(html)) !== null) {
  dates.push(m[1]);
}
console.log('Store dates found in index.html:', dates);

// Also check any other store assignments
const regex2 = /store\[['"]([^'"]+)['"]\]\s*=\s*([a-zA-Z0-9_]+)/g;
let m2;
while ((m2 = regex2.exec(html)) !== null) {
  console.log('store[' + m2[1] + '] = ' + m2[2]);
}
