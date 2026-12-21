import type { Run } from "./store.js";

export class Busy extends Error {}

// Queue before checkout so bursts don't consume the connection handshake timeout.
// Only signal retry when a transaction has not started.
export function bounded(
  run: Run,
  slots = 2,
  timeout = 28000,
  capacity = 128,
): Run {
  let free = slots;
  const pending = new Set<() => void>();
  return async (fn) => {
    if (free) free--;
    else {
      if (pending.size >= capacity) throw new Busy();
      await new Promise<void>((resolve, reject) => {
        const grant = () => {
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(() => {
          pending.delete(grant);
          reject(new Busy());
        }, timeout);
        pending.add(grant);
      });
    }
    try {
      return await run(fn);
    } finally {
      const next = pending.values().next().value;
      if (next) {
        pending.delete(next);
        next();
      } else free++;
    }
  };
}
