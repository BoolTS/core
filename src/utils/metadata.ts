import {
    defineMetadata as define,
    getMetadata as getInherited,
    getOwnMetadata as getOwn,
    hasMetadata as hasInherited,
    hasOwnMetadata as hasOwn
} from "reflect-metadata/no-conflict";

/**
 * Attaches a value to a class, or to one of its methods.
 * The core only reads and writes metadata with the functions of this file.
 * @param key key of the value
 * @param value value to attach
 * @param target class which owns the value
 * @param methodName method which owns the value, the class itself when it is omitted
 */
export const defineMetadata = (
    key: symbol,
    value: unknown,
    target: Object,
    methodName?: string | symbol
) => define(key, value, target, methodName as string);

/**
 * Reads a value of a class or method, values of parent classes are ignored
 * @template T type of the value
 * @param key key of the value
 * @param target class which owns the value
 * @param methodName method which owns the value, the class itself when it is omitted
 * @returns the value, undefined at runtime when the key does not exist
 */
export const getMetadata = <T = any>(
    key: symbol,
    target: Object,
    methodName?: string | symbol
): T => getOwn(key, target, methodName as string);

/**
 * Checks if a class or method has a key, keys of parent classes are ignored
 * @param key key to look for
 * @param target class which owns the value
 * @param methodName method which owns the value, the class itself when it is omitted
 * @returns true when the key exists, even if its value is undefined
 */
export const hasMetadata = (
    key: symbol,
    target: Object,
    methodName?: string | symbol
): boolean => hasOwn(key, target, methodName as string);

/**
 * Reads a value of a class, or of its closest parent class which has the key
 * @template T type of the value
 * @param key key of the value
 * @param target class to start from
 * @returns the value, undefined at runtime when the key does not exist
 */
export const getInheritedMetadata = <T = any>(key: symbol, target: Object): T =>
    getInherited(key, target);

/**
 * Checks if a class or one of its parent classes has a key
 * @param key key to look for
 * @param target class to start from
 * @returns true when the key exists, even if its value is undefined
 */
export const hasInheritedMetadata = (key: symbol, target: Object) => hasInherited(key, target);
