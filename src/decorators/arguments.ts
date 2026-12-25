import {
    argumentsKey,
    contextArgsKey,
    httpServerArgsKey,
    paramArgsKey,
    paramsArgsKey,
    queryArgsKey,
    requestArgsKey,
    requestBodyArgsKey,
    requestHeaderArgsKey,
    requestHeadersArgsKey,
    responseHeadersArgsKey,
    routeModelArgsKey
} from "../constants/keys";
import type { IContext } from "../interfaces";

import { defineMetadata, getMetadata } from "../utils/metadata";

export type TArgumentsMetadata<TValidationSchema = unknown> =
    | {
          index: number;
          type: typeof requestHeadersArgsKey;
          validationSchema?:
              | TValidationSchema
              | ((context: IContext) => Promise<TValidationSchema> | TValidationSchema);
      }
    | {
          index: number;
          type: typeof requestHeaderArgsKey;
          key: string;
          validationSchema?:
              | TValidationSchema
              | ((context: IContext) => Promise<TValidationSchema> | TValidationSchema);
      }
    | {
          index: number;
          type: typeof requestBodyArgsKey;
          validationSchema?:
              | TValidationSchema
              | ((context: IContext) => Promise<TValidationSchema> | TValidationSchema);
          parser: "arrayBuffer" | "blob" | "formData" | "json" | "text";
      }
    | {
          index: number;
          type: typeof paramsArgsKey;
          validationSchema?:
              | TValidationSchema
              | ((context: IContext) => Promise<TValidationSchema> | TValidationSchema);
      }
    | {
          index: number;
          type: typeof paramArgsKey;
          key: string;
          validationSchema?:
              | TValidationSchema
              | ((context: IContext) => Promise<TValidationSchema> | TValidationSchema);
      }
    | {
          index: number;
          type: typeof queryArgsKey;
          validationSchema?:
              | TValidationSchema
              | ((context: IContext) => Promise<TValidationSchema> | TValidationSchema);
      }
    | {
          index: number;
          type: typeof requestArgsKey;
      }
    | {
          index: number;
          type: typeof responseHeadersArgsKey;
      }
    | {
          index: number;
          type: typeof contextArgsKey;
          key?: symbol;
      }
    | {
          index: number;
          type: typeof routeModelArgsKey;
      }
    | {
          index: number;
          type: typeof httpServerArgsKey;
      };

export type TArgumentsMetadataCollection = Record<`argumentIndexes.${number}`, TArgumentsMetadata>;

export const RequestHeaders =
    <TTarget extends Object, TValidationSchema = unknown>(validationSchema?: TValidationSchema) =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: requestHeadersArgsKey,
            validationSchema: validationSchema
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof requestHeadersArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const RequestHeader =
    <TTarget extends Object, TValidationSchema = unknown>(
        key: string,
        validationSchema?: TValidationSchema
    ) =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: requestHeaderArgsKey,
            key: key,
            validationSchema: validationSchema
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof requestHeaderArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const RequestBody =
    <TTarget extends Object, TValidationSchema = unknown>(
        validationSchema?: TValidationSchema,
        parser: "arrayBuffer" | "blob" | "formData" | "json" | "text" = "json"
    ) =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: requestBodyArgsKey,
            validationSchema: validationSchema,
            parser: parser
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof requestBodyArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const Params =
    <TTarget extends Object, TValidationSchema = unknown>(validationSchema?: TValidationSchema) =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: paramsArgsKey,
            validationSchema: validationSchema
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof paramsArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const Param =
    <TTarget extends Object, TValidationSchema = unknown>(
        key: string,
        validationSchema?: TValidationSchema
    ) =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: paramArgsKey,
            key: key,
            validationSchema: validationSchema
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof paramArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const Query =
    <TTarget extends Object, TValidationSchema = unknown>(validationSchema?: TValidationSchema) =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: queryArgsKey,
            validationSchema: validationSchema
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof queryArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const Request =
    <TTarget extends Object, TValidationSchema = unknown>() =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: requestArgsKey
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof requestArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const ResponseHeaders =
    <TTarget extends Object>() =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: responseHeadersArgsKey
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof responseHeadersArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const Context =
    <TTarget extends Object>(key?: symbol) =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: contextArgsKey,
            key: key
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof contextArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const RouteModel =
    <TTarget extends Object>() =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: routeModelArgsKey
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof routeModelArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };

export const HttpServer =
    <TTarget extends Object>() =>
    (target: TTarget, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const metadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target.constructor, methodName) || {};

        metadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: httpServerArgsKey
        } satisfies Extract<
            TArgumentsMetadata,
            {
                type: typeof httpServerArgsKey;
            }
        >;

        defineMetadata(argumentsKey, metadata, target.constructor, methodName);
    };
