import type { TConstructor } from "../utils";
import type { TArgumentsMetadataCollection } from "./arguments";
import type { TWebSocketEventMetadata } from "./webSocketEvent";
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
export declare const WebSocket: <T extends TConstructor<Object>>(args?: Partial<{
    prefix: string;
}>) => (target: T) => void;
export default WebSocket;
