import { WorldEvent } from './types';

type EventHandler = (event: WorldEvent) => void;

export class WorldEventBus {
  private listeners = new Map<string, Set<EventHandler>>();
  private wildcardListeners = new Set<EventHandler>();
  private history: WorldEvent[] = [];
  private maxHistory = 120;
  private seq = 0;
  private getTimeLabel: () => string = () => '08:00';

  setTimeProvider(fn: () => string) {
    this.getTimeLabel = fn;
  }

  on(eventType: string, handler: EventHandler): () => void {
    if (eventType === '*') {
      this.wildcardListeners.add(handler);
      return () => this.wildcardListeners.delete(handler);
    }
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType)!.add(handler);
    return () => {
      this.listeners.get(eventType)?.delete(handler);
    };
  }

  emit(type: string, source: string, payload: Record<string, unknown> = {}): WorldEvent {
    const event: WorldEvent = {
      id: `evt_${++this.seq}_${Date.now().toString(36)}`,
      type,
      timestamp: Date.now(),
      gameTime: this.getTimeLabel(),
      source,
      payload,
    };

    this.history.unshift(event);
    if (this.history.length > this.maxHistory) {
      this.history.length = this.maxHistory;
    }

    const specific = this.listeners.get(type);
    if (specific) {
      for (const fn of specific) {
        try {
          fn(event);
        } catch (err) {
          console.error('[WorldEventBus] Listener error:', err);
        }
      }
    }

    for (const fn of this.wildcardListeners) {
      try {
        fn(event);
      } catch (err) {
        console.error('[WorldEventBus] Wildcard listener error:', err);
      }
    }

    return event;
  }

  getHistory(): WorldEvent[] {
    return this.history;
  }

  clearHistory() {
    this.history = [];
  }
}
