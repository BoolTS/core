import {
    defineMetadata,
    getInheritedMetadata,
    getMetadata,
    hasInheritedMetadata,
    hasMetadata
} from "../utils/metadata";

type TDecoratedClass = new (...args: any[]) => unknown;

type TCustomDecorator<TArguments extends Array<any>, TValue, TDecorator> = ((
    ...args: TArguments
) => TDecorator) &
    Readonly<{
        get: (source: TDecoratorSource) => TValue | undefined;
        has: (source: TDecoratorSource) => boolean;
    }>;

export type TDecoratorSource =
    | TDecoratedClass
    | Readonly<{ class: TDecoratedClass; funcName: string | symbol }>
    | null
    | undefined;

/**
 * Creates a decorator which stores a value, together with the functions which read it
 * @template TArguments arguments of the decorator
 * @template TValue type of the stored value
 * @template TDecorator kind of decorator to return
 * @param kind places where the decorator can be used
 * @param resolve converts the arguments of the decorator to the stored value
 * @returns decorator with its `get` and `has` functions
 */
const create = <TArguments extends Array<any>, TValue, TDecorator>(
    kind: "class" | "method" | "class or method",
    resolve: (...args: TArguments) => TValue
): TCustomDecorator<TArguments, TValue, TDecorator> => {
    const key = Symbol("customDecorator");

    const decorator = (...args: TArguments) => {
        const value = resolve(...args);

        return (target: Object, methodName?: string | symbol, descriptor?: unknown) => {
            const isClass = methodName === undefined && descriptor === undefined;
            const isMethod =
                methodName !== undefined &&
                typeof (descriptor as PropertyDescriptor | undefined)?.value === "function";

            if (!(isClass && kind !== "method") && !(isMethod && kind !== "class")) {
                throw Error(`This decorator can only be used on a ${kind}.`);
            }

            defineMetadata(
                key,
                value,
                typeof target === "function" ? target : target.constructor,
                methodName
            );
        };
    };

    const find = (source: TDecoratorSource): Readonly<{ value: TValue }> | undefined => {
        if (!source) {
            return undefined;
        }

        if (typeof source !== "function") {
            return hasMetadata(key, source.class, source.funcName)
                ? { value: getMetadata(key, source.class, source.funcName) }
                : find(source.class);
        }

        return hasInheritedMetadata(key, source)
            ? { value: getInheritedMetadata(key, source) }
            : undefined;
    };

    return Object.assign(decorator as (...args: TArguments) => TDecorator, {
        get: (source: TDecoratorSource) => find(source)?.value,
        has: (source: TDecoratorSource) => !!find(source)
    });
};

/**
 * Creates a decorator for classes and methods.
 * `get` and `has` read the value of the method first, then of its class and parent classes.
 * @template TArguments arguments of the decorator
 * @template TValue type of the stored value
 * @param resolve converts the arguments of the decorator to the stored value, `true` by default
 * @returns decorator with its `get` and `has` functions
 */
export const createDecorator = <TArguments extends Array<any> = [], TValue = true>(
    resolve: (...args: TArguments) => TValue = () => true as TValue
) =>
    create<TArguments, TValue, ClassDecorator & MethodDecorator>("class or method", resolve);

/**
 * Creates a decorator for classes only.
 * `get` and `has` read the value of the class, then of its parent classes.
 * @template TArguments arguments of the decorator
 * @template TValue type of the stored value
 * @param resolve converts the arguments of the decorator to the stored value, `true` by default
 * @returns decorator with its `get` and `has` functions
 */
export const createClassDecorator = <TArguments extends Array<any> = [], TValue = true>(
    resolve: (...args: TArguments) => TValue = () => true as TValue
) => create<TArguments, TValue, ClassDecorator>("class", resolve);

/**
 * Creates a decorator for methods only
 * @template TArguments arguments of the decorator
 * @template TValue type of the stored value
 * @param resolve converts the arguments of the decorator to the stored value, `true` by default
 * @returns decorator with its `get` and `has` functions
 */
export const createMethodDecorator = <TArguments extends Array<any> = [], TValue = true>(
    resolve: (...args: TArguments) => TValue = () => true as TValue
) => create<TArguments, TValue, MethodDecorator>("method", resolve);
