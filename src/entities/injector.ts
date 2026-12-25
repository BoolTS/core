import "reflect-metadata";
import {
    controllerKey,
    guardKey,
    injectableKey,
    injectKey,
    interceptorKey,
    middlewareKey,
    webSocketKey
} from "../constants/keys";

type TDefinition<T = unknown> = { new (...args: unknown[]): T } | string | symbol;

interface IInjector {
    set(key: TDefinition, value: unknown): void;
    get<T>(definition: TDefinition): T | undefined;
}

/**
 * Dependency container which creates each class once and keeps its instance
 */
export class Injector implements IInjector {
    private readonly _mapper: Map<Function | string | symbol, unknown> = new Map();

    /**
     * Creates an injector, with a copy of the entries of other injectors.
     * When a key exists in many injectors, the last value is kept.
     * @param injectors injectors to copy from
     */
    constructor(...injectors: Array<Injector>) {
        injectors.forEach((injector) => {
            injector.entries.forEach(([key, value]) => {
                this._mapper.set(key, value);
            });
        });
    }

    /**
     * Finds a value. A class without an instance is created together with its dependencies, then kept.
     * Throws when the class has no decorator which allows injection.
     * @template T type of the value
     * @param definition class, string or symbol which identifies the value
     * @returns the value, or undefined when a string or symbol is not registered
     */
    get<T>(definition: TDefinition) {
        if (this._mapper.has(definition)) {
            return this._mapper.get(definition) as T;
        }

        if (typeof definition !== "function") {
            return undefined;
        }

        const ownMetadataKeys = Reflect.getMetadataKeys(definition);

        if (
            ![
                injectableKey,
                controllerKey,
                middlewareKey,
                guardKey,
                interceptorKey,
                webSocketKey
            ].some((value) => ownMetadataKeys.includes(value))
        ) {
            throw Error(
                "Missing dependency declaration, please check @Injectable() used on dependency(ies)."
            );
        }

        const dependencies: TDefinition<unknown>[] =
            Reflect.getOwnMetadata(injectKey, definition) || [];
        const injections: unknown[] = dependencies.map((dependency) => this.get(dependency));
        const instance = new definition(...injections);

        this._mapper.set(definition, instance);

        return instance as T;
    }

    /**
     * Registers a value, throws when the key already exists
     * @param key class, string or symbol which identifies the value
     * @param value value to register
     */
    set(key: TDefinition, value: unknown) {
        if (this._mapper.has(key)) {
            throw Error(`${String(key)} already exists in injector collection.`);
        }

        this._mapper.set(key, value);
    }

    /**
     * Lists everything in the injector
     * @returns copy of the keys and values
     */
    get entries() {
        return [...this._mapper.entries()];
    }
}

export default Injector;
