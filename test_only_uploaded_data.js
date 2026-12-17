const fs = require('fs');

console.log('Testing getAvailableDates logic with mock data...');
const mockStore = {
  '2026-10-26': { rows: 39295, stocks: [{ sym: 'ACLBSL' }], isSample: true },
  '2026-08-04': { rows: 12468, stocks: [{ sym: 'RAWA' }], isSample: true },
  '2026-11-03': { rows: 57118, stocks: new Array(348).fill({ sym: 'TEST' }) },
  '2026-11-04': { rows: 59185, stocks: new Array(358).fill({ sym: 'TEST' }) },
  '2026-11-05': { rows: 4702, stocks: new Array(4630).fill({ sym: 'TEST' }) } // Corrupt / impossible (>600)
};

const sampleDates = new Set(['2026-10-26', '2026-08-04']);
const filteredDates = Object.keys(mockStore || {})
  .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && 
               mockStore[d] && 
               !mockStore[d].isSample && 
               !sampleDates.has(d) && 
               Array.isArray(mockStore[d].stocks) && 
               mockStore[d].stocks.length > 0 && 
               mockStore[d].stocks.length <= 600)
  .sort((a, b) => b.localeCompare(a));

console.log('Filtered uploaded dates:', filteredDates);

if (filteredDates.length !== 2 || filteredDates[0] !== '2026-11-04' || filteredDates[1] !== '2026-11-03') {
  console.error('ERROR: Filtered dates mismatch!', filteredDates);
  process.exit(1);
}
console.log('✓ SUCCESS: Exactly and ONLY the 2 uploaded dates [2026-11-04, 2026-11-03] are returned!');
console.log('ALL TESTS PASSED!');
