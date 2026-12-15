import type { TConstructor } from "../utils";
type TLoaders<TConfig extends {} = {}> = Record<string | symbol, (args: {
    config: TConfig;
}) => [string | symbol, unknown] | Promise<[string | symbol, unknown]>>;
export type TContainerConfig<TConfig> = TConfig | (() => TConfig | Promise<TConfig>) | Readonly<{
    key: symbol;
    value: TConfig | (() => TConfig | Promise<TConfig>);
}>;
export type TContainerOptions<TConfig extends {} = {}> = Partial<{
    prefix: string;
    loaders: TLoaders<TConfig>;
    config: TContainerConfig<TConfig>;
    modules: Array<TConstructor>;
    dependencies: Array<TConstructor>;
    middlewares: Array<TConstructor>;
    guards: Array<TConstructor>;
    interceptors: Array<TConstructor>;
}> | undefined;
export type TContainerMetadata<TConfig extends {} = {}> = Partial<{
    prefix: string;
    loaders: TLoaders<TConfig>;
    config: TContainerConfig<TConfig>;
    modules: Array<TConstructor>;
    dependencies: Array<TConstructor>;
    middlewares: Array<TConstructor>;
    guards: Array<TConstructor>;
    interceptors: Array<TConstructor>;
}> | undefined;
export declare const Container: <TConfig extends {} = {}, K extends TConstructor = TConstructor>(args?: TContainerOptions<TConfig>) => (target: K) => void;
export default Container;
