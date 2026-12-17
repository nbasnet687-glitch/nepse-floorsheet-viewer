const fs = require('fs');
const html = fs.readFileSync('C:/Users/nbasn/Desktop/floorsheet-viewer/index.html', 'utf8');

const m1 = html.match(/class=["']col-turnover["'][^>]*style=["'][^"']*["']/);
console.log('col-turnover th:', m1 ? m1[0] : 'not found');

const m2 = html.match(/style=["'][^"']*min-width:\s*1[79]5px[^"']*["'][^>]*class=["'][^"']*col-turnover[^"']*["']/);
console.log('col-turnover td:', m2 ? m2[0] : 'not found');

const m3 = html.match(/class=["']col-vwap["'][^>]*style=["'][^"']*["']/);
console.log('col-vwap th:', m3 ? m3[0] : 'not found');

const m4 = html.match(/class=["'][^"']*col-vwap[^"']*["'][^>]*style=["'][^"']*min-width:\s*1[24]0px[^"']*["']/);
console.log('col-vwap td:', m4 ? m4[0] : 'not found');
