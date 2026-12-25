import type { TWebSocketEventHandlerMetadata } from "../decorators";
import type { WebSocketRoute } from "./webSocketRoute";
/**
 * Group of event routes which share the path of one webSocket class
 */
export declare class WebSocketRouter {
    readonly rawAlias: string;
    readonly alias: string;
    readonly routes: Array<WebSocketRoute>;
    /**
     * Creates a router for one webSocket path
     * @param rawAlias path of the webSocket, its extra slashes are removed to make the alias
     */
    constructor(rawAlias?: string);
    /**
     * Adds event routes to the router, a route which is already in the router is skipped
     * @param routes event routes to add
     * @returns this router
     */
    addRoutes(...routes: Array<WebSocketRoute>): ThisType<WebSocketRouter>;
    /**
     * Sets the instance which every handler in the router uses as `this`
     * @param instance instance of the webSocket class
     * @returns this router
     */
    bind(instance: Object): ThisType<WebSocketRouter>;
    /**
     * Collects the handlers of every route in the router
     * @returns map from `alias:::eventName` to the metadata of the handler
     */
    execute(): Map<string, TWebSocketEventHandlerMetadata>;
    /**
     * Removes duplicated, leading and trailing slashes
     * @param alias path to clean
     * @returns path without extra slashes
     */
    static thinAlias(alias: string): string;
}
export default WebSocketRouter;
