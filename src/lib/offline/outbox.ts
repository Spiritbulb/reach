import { emitDataChanged } from './events';
import { offlineStore } from './store';

// Actions taken offline that are safe to send later. Only "mark delivered" qualifies: couriers hand
// over orders where signal is poor, and sending it twice is harmless (the server just sets the
// order fulfilled). Payments, orders and admin decisions always need a live connection.
const KEY = 'outbox';

export type Pending = { kind: 'deliver'; orderId: string; at: number };

let flushing: Promise<void> | null = null;

export const outbox = {
  async list(): Promise<Pending[]> {
    return (await offlineStore.get<Pending[]>(KEY)) ?? [];
  },

  async add(item: Pending): Promise<void> {
    const items = (await outbox.list()).filter((p) => !(p.kind === item.kind && p.orderId === item.orderId));
    await offlineStore.set(KEY, [...items, item]);
  },

  async deliveredIds(): Promise<Set<string>> {
    return new Set((await outbox.list()).filter((p) => p.kind === 'deliver').map((p) => p.orderId));
  },

  /**
   * Sends everything queued, oldest first. `send` throws on failure; `isOffline` tells a lost
   * connection (keep the item and stop) from the server refusing it (drop it: retrying won't help).
   */
  flush(send: (item: Pending) => Promise<void>, isOffline: (e: unknown) => boolean): Promise<void> {
    if (flushing) return flushing;
    flushing = (async () => {
      const items = await outbox.list();
      if (!items.length) return;
      const left: Pending[] = [];
      let stopped = false;
      for (const item of items) {
        if (stopped) {
          left.push(item);
          continue;
        }
        try {
          await send(item);
        } catch (e) {
          if (isOffline(e)) {
            stopped = true;
            left.push(item);
          } else {
            console.warn('[outbox] dropped', item, e);
          }
        }
      }
      // Keep anything queued while this flush was running.
      const seen = new Set(items.map((p) => `${p.kind}:${p.orderId}:${p.at}`));
      const added = (await outbox.list()).filter((p) => !seen.has(`${p.kind}:${p.orderId}:${p.at}`));
      await offlineStore.set(KEY, [...left, ...added]);
      if (left.length < items.length) emitDataChanged();
    })().finally(() => {
      flushing = null;
    });
    return flushing;
  },
};
