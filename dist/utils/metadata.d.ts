/**
 * Attaches a value to a class, or to one of its methods.
 * The core only reads and writes metadata with the functions of this file.
 * @param key key of the value
 * @param value value to attach
 * @param target class which owns the value
 * @param methodName method which owns the value, the class itself when it is omitted
 */
export declare const defineMetadata: (key: symbol, value: unknown, target: Object, methodName?: string | symbol) => void;
/**
 * Reads a value of a class or method, values of parent classes are ignored
 * @template T type of the value
 * @param key key of the value
 * @param target class which owns the value
 * @param methodName method which owns the value, the class itself when it is omitted
 * @returns the value, undefined at runtime when the key does not exist
 */
export declare const getMetadata: <T = any>(key: symbol, target: Object, methodName?: string | symbol) => T;
/**
 * Checks if a class or method has a key, keys of parent classes are ignored
 * @param key key to look for
 * @param target class which owns the value
 * @param methodName method which owns the value, the class itself when it is omitted
 * @returns true when the key exists, even if its value is undefined
 */
export declare const hasMetadata: (key: symbol, target: Object, methodName?: string | symbol) => boolean;
/**
 * Reads a value of a class, or of its closest parent class which has the key
 * @template T type of the value
 * @param key key of the value
 * @param target class to start from
 * @returns the value, undefined at runtime when the key does not exist
 */
export declare const getInheritedMetadata: <T = any>(key: symbol, target: Object) => T;
/**
 * Checks if a class or one of its parent classes has a key
 * @param key key to look for
 * @param target class to start from
 * @returns true when the key exists, even if its value is undefined
 */
export declare const hasInheritedMetadata: (key: symbol, target: Object) => boolean;
