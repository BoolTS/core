import type { Server } from "bun";
import type { TConstructor } from "../utils";
import type { TArgumentsMetadataCollection } from "./arguments";
import type { TWebSocketEventMetadata } from "./webSocketEvent";

import { webSocketEventKey, webSocketKey } from "../constants/keys";

export type TWebSocketHttpRouteMetadata = {
    path: string;
    httpMethod: "GET" | "POST";
    methodName: symbol;
    descriptor: PropertyDescriptor;
    argumentsMetadata: TArgumentsMetadataCollection;
};

export type TWebSocketUpgradeData<T extends Record<string, unknown> = Record<string, unknown>> = {
    pathname: string;
    method: string;
    data: T;
};

export type TWebSocketHttpMetadata = TWebSocketHttpRouteMetadata[];

export type TWebSocketMetadata = Required<{
    prefix: string;
    events: TWebSocketEventMetadata;
    http: TWebSocketHttpMetadata;
}>;

const upgradeHandlerSymbol = Symbol("__bool:webSocket.upgrade__");

const upgradeHandler = (
    server: Server<TWebSocketUpgradeData>,
    request: Request,
    data: Record<string, unknown>
) => {
    const url = new URL(request.url);

    return server.upgrade(
        request,
        Object.freeze({
            headers: request.headers,
            data: Object.freeze({
                method: request.method.toUpperCase(),
                pathname: url.pathname,
                data: data
            })
        })
    );
};

export const WebSocket =
    <T extends TConstructor<Object>>(
        args?: Partial<{
            prefix: string;
        }>
    ) =>
    (target: T) => {
        const { prefix } = args || {};

        target.prototype[upgradeHandlerSymbol] = upgradeHandler;

        const descriptor = Object.getOwnPropertyDescriptor(target.prototype, upgradeHandlerSymbol);

        const httpMetadata: TWebSocketHttpMetadata = !descriptor
            ? []
            : [
                  {
                      path: "/",
                      httpMethod: "GET",
                      methodName: upgradeHandlerSymbol,
                      descriptor: descriptor,
                      argumentsMetadata: {}
                  },
                  {
                      path: "/",
                      httpMethod: "POST",
                      methodName: upgradeHandlerSymbol,
                      descriptor: descriptor,
                      argumentsMetadata: {}
                  }
              ];

        const metadata: TWebSocketMetadata = {
            prefix: !prefix?.startsWith("/") ? `/${prefix || ""}` : prefix,
            events: Reflect.getOwnMetadata(webSocketEventKey, target) || {},
            http: httpMetadata
        };

        Reflect.defineMetadata(webSocketKey, metadata, target);
    };

export default WebSocket;
