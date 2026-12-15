export interface IMiddleware<T = unknown, K = unknown> {
    start?(...args: unknown[]): T | Promise<T>;
    end?(...args: unknown[]): K | Promise<K>;
}
