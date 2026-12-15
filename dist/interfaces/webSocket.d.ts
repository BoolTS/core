export interface IWebSocket<T = any> {
    upgrade?(...args: Array<unknown>): Promise<T> | T;
}
