import type { TConstructor } from "../utils";
import type { TArgumentsMetadataCollection } from "./arguments";
import type { TWebSocketEventMetadata } from "./webSocketEvent";

import { argumentsKey, webSocketEventKey, webSocketKey } from "../constants/keys";

export type TWebSocketHttpRouteMetadata = {
    path: string;
    httpMethod: "GET" | "POST";
    methodName: "upgrade";
    descriptor: PropertyDescriptor | undefined;
    argumentsMetadata: TArgumentsMetadataCollection;
};

export type TWebSocketHttpMetadata = TWebSocketHttpRouteMetadata[];

export type TWebSocketMetadata = Required<{
    prefix: string;
    events: TWebSocketEventMetadata;
    httpMetadata: TWebSocketHttpMetadata;
}>;

export type TWebSocketUpgradeData<T extends unknown = unknown> = {
    pathname: string;
    method: string;
    data: T;
};

export const WebSocket =
    <T extends TConstructor<Object>>(
        args?: Partial<{
            prefix: string;
        }>
    ) =>
    (target: T) => {
        const { prefix } = args || {};

        const descriptor = Object.getOwnPropertyDescriptor(target.prototype, "upgrade");

        const argumentsMetadata: TArgumentsMetadataCollection =
            Reflect.getOwnMetadata(argumentsKey, target, "upgrade") || {};

        const httpMetadata: TWebSocketHttpMetadata = [
            {
                path: "/",
                httpMethod: "GET",
                methodName: "upgrade",
                descriptor: descriptor,
                argumentsMetadata: argumentsMetadata
            },
            {
                path: "/",
                httpMethod: "POST",
                methodName: "upgrade",
                descriptor: descriptor,
                argumentsMetadata: argumentsMetadata
            }
        ];

        const metadata: TWebSocketMetadata = {
            prefix: !prefix?.startsWith("/") ? `/${prefix || ""}` : prefix,
            events: Reflect.getOwnMetadata(webSocketEventKey, target) || {},
            httpMetadata: httpMetadata
        };

        Reflect.defineMetadata(webSocketKey, metadata, target);
    };

export default WebSocket;
