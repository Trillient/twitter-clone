type Listener<T = any> = (payload: T) => void;

const listeners: Record<string, Set<Listener>> = {};

export const eventBus = {
  on<T = any>(event: string, listener: Listener<T>): () => void {
    if (!listeners[event]) listeners[event] = new Set();
    listeners[event].add(listener as Listener);
    return () => {
      listeners[event]?.delete(listener as Listener);
    };
  },
  off<T = any>(event: string, listener: Listener<T>) {
    listeners[event]?.delete(listener as Listener);
  },
  emit<T = any>(event: string, payload: T): void {
    listeners[event]?.forEach((l) => {
      try {
        l(payload);
      } catch (err) {
        // swallow to avoid breaking others
        console.error(`eventBus listener error for '${event}':`, err);
      }
    });
  },
};

export default eventBus;


