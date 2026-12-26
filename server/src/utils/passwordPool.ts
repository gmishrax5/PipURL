import bcrypt from 'bcryptjs';
import { createRequire } from 'node:module';
import os from 'node:os';
import { Worker } from 'node:worker_threads';

const require = createRequire(import.meta.url);
const BCRYPT_MODULE_PATH = require.resolve('bcryptjs');
const MAX_POOL_SIZE = Math.min(4, Math.max(2, os.availableParallelism()));

type WorkerOp =
  | { op: 'hash'; password: string; rounds: number }
  | { op: 'compare'; password: string; hash: string };

interface QueuedTask {
  payload: WorkerOp;
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
}

interface WorkerSlot {
  worker: Worker;
  busy: boolean;
  currentTaskId: number | null;
}

const WORKER_SCRIPT = `
const { parentPort, workerData } = require('node:worker_threads');
const bcryptLib = require(workerData.bcryptPath);

parentPort.on('message', async (msg) => {
  const { id, payload } = msg;
  try {
    const result =
      payload.op === 'hash'
        ? await bcryptLib.hash(payload.password, payload.rounds)
        : await bcryptLib.compare(payload.password, payload.hash);
    parentPort.postMessage({ id, ok: true, result });
  } catch (err) {
    parentPort.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});
`;

let nextTaskId = 1;
const slots: WorkerSlot[] = [];
const pendingTasks = new Map<number, QueuedTask>();
const taskQueue: Array<{ id: number; task: QueuedTask }> = [];

function spawnSlot(): WorkerSlot {
  const worker = new Worker(WORKER_SCRIPT, {
    eval: true,
    workerData: { bcryptPath: BCRYPT_MODULE_PATH },
  });
  worker.unref();

  const slot: WorkerSlot = {
    worker,
    busy: false,
    currentTaskId: null,
  };

  worker.on('message', (msg: { id: number; ok: boolean; result?: unknown; error?: string }) => {
    const queued = pendingTasks.get(msg.id);
    pendingTasks.delete(msg.id);
    slot.busy = false;
    slot.currentTaskId = null;
    worker.unref();

    if (queued) {
      if (msg.ok) {
        queued.resolve(msg.result);
      } else {
        queued.reject(new Error(msg.error || 'Bcrypt worker error'));
      }
    }

    pumpQueue();
  });

  worker.on('error', (err) => {
    if (slot.currentTaskId !== null) {
      const queued = pendingTasks.get(slot.currentTaskId);
      pendingTasks.delete(slot.currentTaskId);
      queued?.reject(err);
    }
    const idx = slots.indexOf(slot);
    if (idx !== -1) slots.splice(idx, 1);
    pumpQueue();
  });

  slots.push(slot);
  return slot;
}

function pumpQueue(): void {
  while (taskQueue.length > 0) {
    let slot = slots.find((candidate) => !candidate.busy);
    if (!slot && slots.length < MAX_POOL_SIZE) {
      slot = spawnSlot();
    }
    if (!slot) return;

    const next = taskQueue.shift();
    if (!next) return;

    slot.busy = true;
    slot.currentTaskId = next.id;
    slot.worker.ref();
    pendingTasks.set(next.id, next.task);
    slot.worker.postMessage({ id: next.id, payload: next.task.payload });
  }
}

function runInPool<T>(payload: WorkerOp): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = nextTaskId++;
    taskQueue.push({
      id,
      task: {
        payload,
        resolve: (value) => resolve(value as T),
        reject,
      },
    });
    pumpQueue();
  });
}

// Execute bcrypt hashing off the main Node.js event loop (falls back cleanly if workers fail)
export async function hashPasswordOffThread(password: string, rounds: number): Promise<string> {
  try {
    return await runInPool<string>({ op: 'hash', password, rounds });
  } catch {
    return bcrypt.hash(password, rounds);
  }
}

// Execute bcrypt comparison off the main Node.js event loop
export async function verifyPasswordOffThread(password: string, hash: string): Promise<boolean> {
  try {
    return await runInPool<boolean>({ op: 'compare', password, hash });
  } catch {
    return bcrypt.compare(password, hash);
  }
}

export async function closePasswordPool(): Promise<void> {
  const active = slots.splice(0, slots.length);
  await Promise.all(active.map((slot) => slot.worker.terminate()));
}
