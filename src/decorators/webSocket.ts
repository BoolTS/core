import type { TConstructor } from "../utils";
import type { TArgumentsMetadataCollection } from "./arguments";
import type { TWebSocketEventMetadata } from "./webSocketEvent";

import { argumentsKey, webSocketEventKey, webSocketKey } from "../constants/keys";
import { defineMetadata, getMetadata } from "../utils/metadata";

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
    <T extends TConstructor>(
        args?: Partial<{
            prefix: string;
        }>
    ) =>
    (target: T) => {
        const { prefix } = args || {};

        const descriptor = Object.getOwnPropertyDescriptor(target.prototype, "upgrade");

        const argumentsMetadata: TArgumentsMetadataCollection =
            getMetadata(argumentsKey, target, "upgrade") || {};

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
            events: getMetadata(webSocketEventKey, target) || {},
            httpMetadata: httpMetadata
        };

        defineMetadata(webSocketKey, metadata, target);
    };

export default WebSocket;
