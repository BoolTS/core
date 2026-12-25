import type { TArgumentsMetadataCollection } from "../decorators/arguments";
import type { TConstructor } from "../utils";

import "reflect-metadata";

import Qs from "qs";

import { Application, Logger } from "../entities";

export type TParamsType = Record<string, string>;

export type TGroupElementModel<
    TFuncName extends keyof TClass,
    TClass extends Object = Object,
    TFunc = TClass[TFuncName]
> = Readonly<{
    class: TClass;
    func: TFunc;
    funcName: TFuncName;
    argumentsMetadata: TArgumentsMetadataCollection;
}>;

export type TBoolFactoryOptions = Required<{
    port: number;
}> &
    Partial<{
        config: Record<string | symbol, unknown> | (() => Record<string | symbol, unknown>);
        prefix: string;
        debug: boolean;
        log: Partial<{
            methods: Array<"GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS">;
        }>;
        queryParser: Parameters<typeof Qs.parse>[1];
        static: Required<{
            path: string;
        }> &
            Partial<{
                headers: TParamsType;
                cacheTimeInSeconds: number;
            }>;
        cors: Partial<{
            credentials: boolean;
            origins: string | Array<string>;
            methods: Array<"GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS">;
            headers: Array<string>;
        }>;
    }>;

export const BoolFactory = async <T extends Object>(
    classConstructor: TConstructor<T>,
    options: TBoolFactoryOptions
) => {
    try {
        const app = new Application(classConstructor, options);

        await app.preLaunch();

        return app;
    } catch (error) {
        options.debug && new Logger("Application").error(error);
        throw error;
    }
};

export default BoolFactory;
