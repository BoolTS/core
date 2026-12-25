type TDecoratedClass = new (...args: any[]) => unknown;
type TCustomDecorator<TArguments extends Array<any>, TValue, TDecorator> = ((...args: TArguments) => TDecorator) & Readonly<{
    get: (source: TDecoratorSource) => TValue | undefined;
    has: (source: TDecoratorSource) => boolean;
}>;
export type TDecoratorSource = TDecoratedClass | Readonly<{
    class: TDecoratedClass;
    funcName: string | symbol;
}> | null | undefined;
/**
 * Creates a decorator for classes and methods.
 * `get` and `has` read the value of the method first, then of its class and parent classes.
 * @template TArguments arguments of the decorator
 * @template TValue type of the stored value
 * @param resolve converts the arguments of the decorator to the stored value, `true` by default
 * @returns decorator with its `get` and `has` functions
 */
export declare const createDecorator: <TArguments extends Array<any> = [], TValue = true>(resolve?: (...args: TArguments) => TValue) => TCustomDecorator<TArguments, TValue, ClassDecorator & MethodDecorator>;
/**
 * Creates a decorator for classes only.
 * `get` and `has` read the value of the class, then of its parent classes.
 * @template TArguments arguments of the decorator
 * @template TValue type of the stored value
 * @param resolve converts the arguments of the decorator to the stored value, `true` by default
 * @returns decorator with its `get` and `has` functions
 */
export declare const createClassDecorator: <TArguments extends Array<any> = [], TValue = true>(resolve?: (...args: TArguments) => TValue) => TCustomDecorator<TArguments, TValue, ClassDecorator>;
/**
 * Creates a decorator for methods only
 * @template TArguments arguments of the decorator
 * @template TValue type of the stored value
 * @param resolve converts the arguments of the decorator to the stored value, `true` by default
 * @returns decorator with its `get` and `has` functions
 */
export declare const createMethodDecorator: <TArguments extends Array<any> = [], TValue = true>(resolve?: (...args: TArguments) => TValue) => TCustomDecorator<TArguments, TValue, MethodDecorator>;
export {};
