/**
 * Test-only HTTP server that synchronizes two processes inside the initial-setup
 * transaction, after each process has read the bootstrap state.
 *
 * This makes the DEFERRED read-to-write race reproducible without changing
 * production code or adding a runtime test hook.
 */
import fs from 'node:fs';
import path from 'node:path';
import { warehouseStore } from './store.ts';

const barrierDir = process.env.RACE_BARRIER_DIR;
const workerId = process.env.RACE_WORKER_ID;
if (!barrierDir || (workerId !== 'a' && workerId !== 'b')) {
  throw new Error('RACE_BARRIER_DIR and RACE_WORKER_ID=a|b are required');
}

const peerId = workerId === 'a' ? 'b' : 'a';
const readyPath = path.join(barrierDir, `ready-${workerId}`);
const peerReadyPath = path.join(barrierDir, `ready-${peerId}`);
const donePath = path.join(barrierDir, `done-${workerId}`);
const peerDonePath = path.join(barrierDir, `done-${peerId}`);
const waitCell = new Int32Array(new SharedArrayBuffer(4));

const originalNeedsInitialSetup = warehouseStore.needsInitialSetup.bind(warehouseStore);
warehouseStore.needsInitialSetup = () => {
  const needsSetup = originalNeedsInitialSetup();
  fs.writeFileSync(readyPath, String(Date.now()));

  // With DEFERRED both transactions reach this point while holding read
  // snapshots. With IMMEDIATE the second waits for the first writer and then
  // observes the completed setup; the timeout lets the first proceed.
  const deadline = Date.now() + 1_500;
  while (
    Date.now() < deadline &&
    !fs.existsSync(peerReadyPath) &&
    !fs.existsSync(peerDonePath)
  ) {
    Atomics.wait(waitCell, 0, 0, 10);
  }

  if (fs.existsSync(peerReadyPath) && !fs.existsSync(peerDonePath)) {
    // Keep both read snapshots alive briefly after both workers have arrived.
    Atomics.wait(waitCell, 0, 0, 150);
  }

  return needsSetup;
};

const originalCompleteInitialSetup = warehouseStore.completeInitialSetup.bind(warehouseStore);
warehouseStore.completeInitialSetup = (params) => {
  try {
    return originalCompleteInitialSetup(params);
  } finally {
    fs.writeFileSync(donePath, String(Date.now()));
  }
};

await import('../server.ts');
