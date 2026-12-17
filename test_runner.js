'use strict';
const { execSync } = require('child_process');

console.log('Running test suite...');
console.log('\n--- 1. Book Agent Integration Test ---');
execSync('node test_book_agent_integration.js', { stdio: 'inherit', cwd: __dirname });

console.log('\n--- 2. Floorsheet Sync & Upload Integration Test ---');
execSync('node test_floorsheet_sync.js', { stdio: 'inherit', cwd: __dirname });

console.log('\n✅ All integration tests passed cleanly!');
