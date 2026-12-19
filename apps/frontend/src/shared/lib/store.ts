export const createStore = <T extends object>(initial: T) => {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    subscribeWith: (connect: () => () => void) => {
      let disconnect: (() => void) | null = null;
      return (listener: () => void) => {
        listeners.add(listener);
        disconnect ??= connect();
        return () => {
          listeners.delete(listener);
          if (listeners.size === 0) {
            disconnect?.();
            disconnect = null;
          }
        };
      };
    },
    update: (patch: Partial<T>) => {
      snapshot = { ...snapshot, ...patch };
      for (const listener of listeners) {
        listener();
      }
    },
  };
};
