export interface IWebSocket<T = unknown> {
    upgrade?(...args: unknown[]): T | Promise<T>;
}
