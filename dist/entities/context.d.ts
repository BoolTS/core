import type { IContext, TContextOptions } from "../interfaces";
export declare class Context implements IContext {
    private readonly _staticMap;
    private readonly _dynamicMap;
    private _options?;
    constructor(...contexts: Array<Context>);
    get<T = unknown>(key: symbol, options?: TContextOptions): T;
    has(key: symbol, options?: TContextOptions): boolean;
    set(key: symbol, value: unknown, options?: TContextOptions): this;
    setOptions(options: TContextOptions): this;
    /**
     * Options of the call take precedence over options of the context
     */
    private _option;
    get staticEntries(): [symbol, unknown][];
    get dynamicEntries(): [symbol, unknown][];
}
export default Context;
