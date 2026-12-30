import type { OrderEventListener, OrderEventPayload, OrderEvents } from '@/domain/orders/ports';
import type { TenantId } from '@/domain/shared/types';

const CHANNEL_NAME = 'heladeria_saas_order_events_v1';

export class MockOrderEvents implements OrderEvents {
  private listeners = new Map<TenantId, Set<OrderEventListener>>();
  private channel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (msg: MessageEvent<OrderEventPayload>) => {
        if (msg.data?.tenantId) {
          this.dispatchLocal(msg.data);
        }
      };
    }
  }

  private dispatchLocal(event: OrderEventPayload): void {
    const set = this.listeners.get(event.tenantId);
    if (!set) return;
    for (const listener of set) {
      listener(event);
    }
  }

  publish(event: OrderEventPayload): void {
    this.dispatchLocal(event);
    if (this.channel) {
      this.channel.postMessage(event);
    }
  }

  subscribe(tenantId: TenantId, listener: OrderEventListener): () => void {
    let set = this.listeners.get(tenantId);
    if (!set) {
      set = new Set();
      this.listeners.set(tenantId, set);
    }
    set.add(listener);
    return () => {
      set?.delete(listener);
    };
  }
}
