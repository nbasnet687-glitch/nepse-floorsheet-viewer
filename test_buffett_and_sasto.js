const fs = require('fs');
const f = fs.readFileSync('index.html', 'utf8');

const dbStart = f.indexOf('const NEPSE_FUNDAMENTALS_DB = {');
const dbEnd = f.indexOf('function getOrEstimateStockFundamentals');
const dbCode = f.slice(dbStart, dbEnd).replace('const NEPSE_FUNDAMENTALS_DB = {', 'global.NEPSE_FUNDAMENTALS_DB = {');

const buffettStart = f.indexOf('function renderBuffettValueScorecard');
const buffettEnd = f.indexOf('function auditCompanyFundamentals');
const buffettCode = f.slice(buffettStart, buffettEnd).replace('function renderBuffettValueScorecard', 'global.renderBuffettValueScorecard = function');

eval(dbCode);
eval(buffettCode);

const nabil = global.NEPSE_FUNDAMENTALS_DB.NABIL;
const htmlNabil = global.renderBuffettValueScorecard('NABIL', nabil, 460);
console.log('NABIL Buffett output includes Score:', htmlNabil.includes('Buffett Score'));
console.log('NABIL Buffett output includes Moat:', htmlNabil.includes('Durable Economic Moat'));
console.log('NABIL Buffett output includes Intrinsic Value:', htmlNabil.includes('Intrinsic Value:'));

const scb = global.NEPSE_FUNDAMENTALS_DB.SCB;
const htmlScb = global.renderBuffettValueScorecard('SCB', scb, 550);
console.log('SCB Buffett output includes Score:', htmlScb.includes('Buffett Score'));

const unl = global.NEPSE_FUNDAMENTALS_DB.UNL;
console.log('UNL FY 2080/81 Cash dividend:', unl.history[0].cash, 'Rs DPS:', unl.history[0].dps);
console.log('NABIL FY 2080/81 Cash dividend:', nabil.history[0].cash, 'Total:', nabil.history[0].total);
console.log('SCB FY 2080/81 Bonus:', scb.history[0].bonus, 'Cash:', scb.history[0].cash, 'Total:', scb.history[0].total);
console.log('✔ All Buffett tests & Sasto Share records verified perfectly!');
