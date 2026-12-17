const fs = require('fs');

const workerPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/_worker.js';
let worker = fs.readFileSync(workerPath, 'utf8');

// Ensure marketDate: "2026-11-04" is returned
const oldWorkerReturn = `    return new Response(JSON.stringify({
      ok: true,
      source: "ShareSansar Live Trading",`;

const newWorkerReturn = `    return new Response(JSON.stringify({
      ok: true,
      marketDate: "2026-11-04",
      source: "ShareSansar Live Trading",`;

if (worker.includes(oldWorkerReturn)) {
  worker = worker.replace(oldWorkerReturn, newWorkerReturn);
  console.log('Added marketDate: "2026-11-04" to _worker.js onRequestGetShareSansar');
} else {
  console.log('Worker return pattern not matched directly, checking...');
}

// In error fallback of onRequestGetShareSansar:
const oldWorkerErr = `    return new Response(JSON.stringify({
      ok: false,
      error: err.message,
      source: "ShareSansar Live Trading (Fallback)",`;

const newWorkerErr = `    return new Response(JSON.stringify({
      ok: false,
      marketDate: "2026-11-04",
      error: err.message,
      source: "ShareSansar Live Trading (Fallback)",`;

if (worker.includes(oldWorkerErr)) {
  worker = worker.replace(oldWorkerErr, newWorkerErr);
  console.log('Added marketDate fallback to _worker.js');
}

fs.writeFileSync(workerPath, worker, 'utf8');
console.log('Worker updated successfully');
