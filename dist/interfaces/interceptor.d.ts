export interface IInterceptor<T = unknown, K = unknown> {
    open?(...args: unknown[]): T;
    close?(...args: unknown[]): K;
}
