import { useEffect, useRef } from 'react';

// "Server data may have changed, reload what you show": fired when the phone comes back online,
// when queued actions finish syncing, and when a push arrives (a new order, a decision).
const listeners = new Set<() => void>();

export function emitDataChanged(): void {
  listeners.forEach((l) => l());
}

/** Runs `reload` whenever server data may have changed, while the calling screen is mounted. */
export function useDataChanged(reload: () => void): void {
  const ref = useRef(reload);
  useEffect(() => {
    ref.current = reload;
  });
  useEffect(() => {
    const l = () => ref.current();
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
}
