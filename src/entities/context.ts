import type { IContext, TContextOptions } from "../interfaces";

export class Context implements IContext {
    private readonly _staticMap = new Map<symbol, unknown>();
    private readonly _dynamicMap = new Map<symbol, unknown>();

    private _options?: TContextOptions = undefined;

    constructor(...contexts: Array<Context>) {
        contexts.forEach((context) => {
            context.staticEntries.forEach(([key, value]) =>
                this.set(key, value, { isStatic: true, isPassthrough: true })
            );
            context.dynamicEntries.forEach(([key, value]) =>
                this.set(key, value, { isStatic: false })
            );
        });
    }

    get<T = unknown>(key: symbol, options?: TContextOptions) {
        return !this._option("isStatic", options)
            ? (this._dynamicMap.get(key) as T)
            : (this._staticMap.get(key) as T);
    }

    has(key: symbol, options?: TContextOptions) {
        return !this._option("isStatic", options) ? this._dynamicMap.has(key) : this._staticMap.has(key);
    }

    set(key: symbol, value: unknown, options?: TContextOptions) {
        if (!this._option("isStatic", options)) {
            this._dynamicMap.set(key, value);
        } else {
            if (!this._staticMap.has(key)) {
                this._staticMap.set(key, value);
            } else if (!this._option("isPassthrough", options)) {
                throw Error(`${String(key)} already exists in context static collection.`);
            }
        }

        return this;
    }

    setOptions(options: TContextOptions) {
        this._options = options;

        return this;
    }

    /**
     * Options of the call take precedence over options of the context
     */
    private _option(name: keyof TContextOptions, options?: TContextOptions) {
        return options && name in options ? options[name] : this._options?.[name];
    }

    get staticEntries() {
        return [...this._staticMap.entries()];
    }

    get dynamicEntries() {
        return [...this._dynamicMap.entries()];
    }
}

export default Context;
