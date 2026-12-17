'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { parseDelimited } = require('./floorsheet_ingest');
const { aggregateRecords, getSyncPayload, saveSyncPayload } = require('./floorsheet_sync');

const tsvPath = path.join(__dirname, 'uploads', 'floorsheet_2026-10-27.tsv');
const tsv = fs.readFileSync(tsvPath, 'utf8');
const records = parseDelimited(tsv);
assert.ok(records.length >= 2, 'expected parsed trades from sample TSV');
assert.strictEqual(records[0].stockSymbol, 'NABIL');

const agg = aggregateRecords(records, '2026-10-27');
assert.ok(agg.dayData.stocks.some(s => s.sym === 'NABIL' && s.B && Object.keys(s.B).length), 'NABIL buyer map missing');
assert.strictEqual(agg.dayData.rows, records.length);

const saved = saveSyncPayload({
  date: '2026-10-27',
  data: agg.dayData,
  raw: agg.trades
});
assert.ok(saved.ok);
assert.ok(saved.dates.includes('2026-10-27'));

const payload = getSyncPayload({ date: '2026-10-27', raw: '1' });
assert.ok(payload.ok);
assert.ok(payload.store['2026-10-27']);
assert.ok(payload.store['2026-10-27'].stocks.length >= 2);
assert.ok(payload.raw.length >= 2);

const app = require('./server');

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

(async () => {
  let serverInstance = null;
  let testPort = 3000;

  try {
    await request({ hostname: '127.0.0.1', port: 3000, path: '/api/health', method: 'GET' });
  } catch(e) {
    // Port 3000 not running, start server on dynamic port
    await new Promise((resolve) => {
      serverInstance = app.listen(0, '127.0.0.1', () => {
        testPort = serverInstance.address().port;
        resolve();
      });
    });
  }

  try {
    const listed = await request({ hostname: '127.0.0.1', port: testPort, path: '/api/floorsheet/sync', method: 'GET' });
    assert.strictEqual(listed.status, 200, 'GET /api/floorsheet/sync should be 200, got ' + listed.status + ' ' + listed.body.slice(0, 200));
    const listedJson = JSON.parse(listed.body);
    assert.ok(listedJson.ok);
    assert.ok(listedJson.dates.includes('2026-10-27'));
    assert.ok(listedJson.store['2026-10-27']);

    const one = await request({ hostname: '127.0.0.1', port: testPort, path: '/api/floorsheet/sync?date=2026-10-27&raw=1', method: 'GET' });
    assert.strictEqual(one.status, 200);
    const oneJson = JSON.parse(one.body);
    assert.ok(oneJson.store['2026-10-27'].stocks.find(s => s.sym === 'NABIL'));

    const boundary = '----testbound';
    const tsvBuf = fs.readFileSync(tsvPath);
    const uploadBody = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="floorsheet"; filename="floorsheet_2026-10-27.tsv"\r\nContent-Type: text/tab-separated-values\r\n\r\n`),
      tsvBuf,
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ]);
    const uploaded = await request({
      hostname: '127.0.0.1',
      port: testPort,
      path: '/api/upload',
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': uploadBody.length
      }
    }, uploadBody);
    assert.strictEqual(uploaded.status, 200, 'TSV upload should be accepted, got ' + uploaded.status + ' ' + uploaded.body.slice(0, 300));
    const uploadedJson = JSON.parse(uploaded.body);
    assert.ok(uploadedJson.ok);

    // Test DELETE endpoint
    const deletedRes = await request({ hostname: '127.0.0.1', port: testPort, path: '/api/floorsheet/sync?date=2026-10-27', method: 'DELETE' });
    assert.strictEqual(deletedRes.status, 200, 'DELETE /api/floorsheet/sync should be 200');
    const deletedJson = JSON.parse(deletedRes.body);
    assert.ok(deletedJson.ok);
    assert.ok(deletedJson.deleted.includes('2026-10-27'));

    const spa = await request({ hostname: '127.0.0.1', port: testPort, path: '/viewer/session', method: 'GET' });
    assert.strictEqual(spa.status, 200);
    assert.ok(spa.body.includes('Floorsheet') || spa.body.includes('<!DOCTYPE html>'));

    console.log('test_floorsheet_sync: all checks passed (including DELETE)');
  } finally {
    if (serverInstance) {
      await new Promise(r => serverInstance.close(r));
    }
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
