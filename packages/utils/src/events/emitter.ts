type Handler<T> = (payload: T) => void;

/**
 * 按事件名分发。请求层只发射，界面在别处订阅，两边不互相引用。
 * on 返回取消订阅。
 */
export function createEmitter<Events extends object>() {
  const listeners = new Map<keyof Events, Set<Handler<never>>>();

  /** 订阅一种事件，返回取消订阅的函数。 */
  function on<K extends keyof Events>(type: K, handler: Handler<Events[K]>) {
    let bucket = listeners.get(type);
    if (!bucket) {
      bucket = new Set();
      listeners.set(type, bucket);
    }
    const wrapped = handler as Handler<never>;
    bucket.add(wrapped);
    return () => {
      bucket.delete(wrapped);
    };
  }

  /** 把载荷发给这种事件的全部订阅者。 */
  function emit<K extends keyof Events>(type: K, payload: Events[K]) {
    listeners.get(type)?.forEach((handler) => handler(payload as never));
  }

  return { on, emit };
}
