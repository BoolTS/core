import "reflect-metadata";
type TDefinition<T = unknown> = {
    new (...args: unknown[]): T;
} | string | symbol;
interface IInjector {
    set(key: TDefinition, value: unknown): void;
    get<T>(definition: TDefinition): T | undefined;
}
/**
 * Dependency container which creates each class once and keeps its instance
 */
export declare class Injector implements IInjector {
    private readonly _mapper;
    /**
     * Creates an injector, with a copy of the entries of other injectors.
     * When a key exists in many injectors, the last value is kept.
     * @param injectors injectors to copy from
     */
    constructor(...injectors: Array<Injector>);
    /**
     * Finds a value. A class without an instance is created together with its dependencies, then kept.
     * Throws when the class has no decorator which allows injection.
     * @template T type of the value
     * @param definition class, string or symbol which identifies the value
     * @returns the value, or undefined when a string or symbol is not registered
     */
    get<T>(definition: TDefinition): T | undefined;
    /**
     * Registers a value, throws when the key already exists
     * @param key class, string or symbol which identifies the value
     * @param value value to register
     */
    set(key: TDefinition, value: unknown): void;
    /**
     * Lists everything in the injector
     * @returns copy of the keys and values
     */
    get entries(): [string | symbol | Function, unknown][];
}
export default Injector;
