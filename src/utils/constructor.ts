export type TConstructor<T extends Object = Object, K extends any[] = any[]> = new (
    ...args: K
) => T;
