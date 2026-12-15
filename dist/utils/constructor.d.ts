export type TConstructor<T, K extends unknown[] = unknown[]> = new (...args: K) => T;
