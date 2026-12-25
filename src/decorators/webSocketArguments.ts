import type { IContext } from "../interfaces";

import {
    webSocketCloseCodeArgsKey,
    webSocketCloseReasonArgsKey,
    webSocketConnectionArgsKey,
    webSocketErrorArgsKey,
    webSocketEventArgumentsKey,
    webSocketMessageArgsKey,
    webSocketServerArgsKey
} from "../constants/keys";
import { defineMetadata, getMetadata } from "../utils/metadata";

export type TWebsocketArgumentsMetadata<TValidationSchema = unknown> =
    | {
          index: number;
          type: typeof webSocketConnectionArgsKey;
      }
    | {
          index: number;
          type: typeof webSocketMessageArgsKey;
          validationSchema?:
              | TValidationSchema
              | ((context: IContext) => Promise<TValidationSchema> | TValidationSchema);
      }
    | {
          index: number;
          type: typeof webSocketServerArgsKey;
      }
    | {
          index: number;
          type: typeof webSocketCloseCodeArgsKey;
      }
    | {
          index: number;
          type: typeof webSocketCloseReasonArgsKey;
      }
    | {
          index: number;
          type: typeof webSocketErrorArgsKey;
      };

export type TWebsocketArgumentsMetadataGroup = Record<string, TWebsocketArgumentsMetadata>;

export const WebSocketConnection =
    <T extends Object>() =>
    (target: T, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const webSocketEventArgumentsMetadata: TWebsocketArgumentsMetadataGroup =
            getMetadata(webSocketEventArgumentsKey, target.constructor, methodName) ||
            {};

        webSocketEventArgumentsMetadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: webSocketConnectionArgsKey
        } satisfies Extract<
            TWebsocketArgumentsMetadata,
            {
                type: typeof webSocketConnectionArgsKey;
            }
        >;

        defineMetadata(
            webSocketEventArgumentsKey,
            webSocketEventArgumentsMetadata,
            target.constructor,
            methodName
        );
    };

export const WebSocketServer =
    <T extends Object>() =>
    (target: T, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const webSocketEventArgumentsMetadata: TWebsocketArgumentsMetadataGroup =
            getMetadata(webSocketEventArgumentsKey, target.constructor, methodName) ||
            {};

        webSocketEventArgumentsMetadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: webSocketServerArgsKey
        } satisfies Extract<
            TWebsocketArgumentsMetadata,
            {
                type: typeof webSocketServerArgsKey;
            }
        >;

        defineMetadata(
            webSocketEventArgumentsKey,
            webSocketEventArgumentsMetadata,
            target.constructor,
            methodName
        );
    };

export const WebSocketCloseCode =
    <T extends Object>() =>
    (target: T, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const webSocketEventArgumentsMetadata: TWebsocketArgumentsMetadataGroup =
            getMetadata(webSocketEventArgumentsKey, target.constructor, methodName) ||
            {};

        webSocketEventArgumentsMetadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: webSocketCloseCodeArgsKey
        } satisfies Extract<
            TWebsocketArgumentsMetadata,
            {
                type: typeof webSocketCloseCodeArgsKey;
            }
        >;

        defineMetadata(
            webSocketEventArgumentsKey,
            webSocketEventArgumentsMetadata,
            target.constructor,
            methodName
        );
    };

export const WebSocketCloseReason =
    <T extends Object>() =>
    (target: T, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const webSocketEventArgumentsMetadata: TWebsocketArgumentsMetadataGroup =
            getMetadata(webSocketEventArgumentsKey, target.constructor, methodName) ||
            {};

        webSocketEventArgumentsMetadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: webSocketCloseReasonArgsKey
        } satisfies Extract<
            TWebsocketArgumentsMetadata,
            {
                type: typeof webSocketCloseReasonArgsKey;
            }
        >;

        defineMetadata(
            webSocketEventArgumentsKey,
            webSocketEventArgumentsMetadata,
            target.constructor,
            methodName
        );
    };

export const WebSocketMessage =
    <T extends Object, TValidationSchema = unknown>(validationSchema?: TValidationSchema) =>
    (target: T, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const webSocketEventArgumentsMetadata: TWebsocketArgumentsMetadataGroup =
            getMetadata(webSocketEventArgumentsKey, target.constructor, methodName) ||
            {};

        webSocketEventArgumentsMetadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: webSocketMessageArgsKey,
            validationSchema: validationSchema
        } satisfies Extract<
            TWebsocketArgumentsMetadata,
            {
                type: typeof webSocketMessageArgsKey;
            }
        >;

        defineMetadata(
            webSocketEventArgumentsKey,
            webSocketEventArgumentsMetadata,
            target.constructor,
            methodName
        );
    };

export const WebSocketError =
    <T extends Object>() =>
    (target: T, methodName: string | symbol | undefined, parameterIndex: number) => {
        if (!methodName) {
            return;
        }

        const webSocketEventArgumentsMetadata: TWebsocketArgumentsMetadataGroup =
            getMetadata(webSocketEventArgumentsKey, target.constructor, methodName) ||
            {};

        webSocketEventArgumentsMetadata[`argumentIndexes.${parameterIndex}`] = {
            index: parameterIndex,
            type: webSocketErrorArgsKey
        } satisfies Extract<
            TWebsocketArgumentsMetadata,
            {
                type: typeof webSocketErrorArgsKey;
            }
        >;

        defineMetadata(
            webSocketEventArgumentsKey,
            webSocketEventArgumentsMetadata,
            target.constructor,
            methodName
        );
    };
