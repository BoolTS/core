import type { IContext, TContextOptions } from "../interfaces";

/**
 * Storage of the values which handlers share during a request.
 * Static values can be set only once, dynamic values can be replaced.
 */
export class Context implements IContext {
    private readonly _staticMap = new Map<symbol, unknown>();
    private readonly _dynamicMap = new Map<symbol, unknown>();

    private _options?: TContextOptions = undefined;

    /**
     * Creates a context, with a copy of the values of other contexts.
     * When a static key exists in many contexts, the first value is kept. For a dynamic key, the last one is.
     * @param contexts contexts to copy from
     */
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

    /**
     * Reads a value
     * @template T type of the value
     * @param key key of the value
     * @param options options of this call, `isStatic` selects the static collection
     * @returns the value, undefined at runtime when the key does not exist
     */
    get<T = unknown>(key: symbol, options?: TContextOptions) {
        return !this._option("isStatic", options)
            ? (this._dynamicMap.get(key) as T)
            : (this._staticMap.get(key) as T);
    }

    /**
     * Checks if a key exists
     * @param key key to look for
     * @param options options of this call, `isStatic` selects the static collection
     * @returns true when the key exists in the selected collection
     */
    has(key: symbol, options?: TContextOptions) {
        return !this._option("isStatic", options) ? this._dynamicMap.has(key) : this._staticMap.has(key);
    }

    /**
     * Stores a value.
     * Throws when the key already exists in the static collection, unless `isPassthrough` is on, which keeps the existing value.
     * @param key key of the value
     * @param value value to store
     * @param options options of this call, `isStatic` selects the static collection
     * @returns this context
     */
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

    /**
     * Replaces the default options, used by the calls which do not give their own
     * @param options new default options
     * @returns this context
     */
    setOptions(options: TContextOptions) {
        this._options = options;

        return this;
    }

    /**
     * Reads one option, options of the call take precedence over options of the context
     * @param name name of the option
     * @param options options of the call
     * @returns value of the option, undefined when it is not set
     */
    private _option(name: keyof TContextOptions, options?: TContextOptions) {
        return options && name in options ? options[name] : this._options?.[name];
    }

    /**
     * Lists the static values
     * @returns copy of the static keys and values
     */
    get staticEntries() {
        return [...this._staticMap.entries()];
    }

    /**
     * Lists the dynamic values
     * @returns copy of the dynamic keys and values
     */
    get dynamicEntries() {
        return [...this._dynamicMap.entries()];
    }
}

export default Context;
