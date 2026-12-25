import type { TWebSocketEventHandlerMetadata } from "../decorators";
import type { WebSocketRouter } from "./webSocketRouter";
/**
 * Collection of every webSocket router in the application
 */
export declare class WebSocketRouterGroup {
    readonly rawPrefix: string;
    readonly prefix: string;
    readonly routers: Array<WebSocketRouter>;
    /**
     * Creates a group of webSocket routers
     * @param rawPrefix prefix of every router in the group, its extra slashes are removed
     */
    constructor(rawPrefix?: string);
    /**
     * Adds routers to the group, a router with an alias which already exists is skipped
     * @param routers routers to add
     * @returns this group
     */
    addRouters(...routers: Array<WebSocketRouter>): ThisType<WebSocketRouterGroup>;
    /**
     * Collects the handlers of every router in the group
     * @returns map from `/prefix/alias:::eventName` to the metadata of the handler
     */
    execute(): Map<string, TWebSocketEventHandlerMetadata>;
    /**
     * Removes duplicated, leading and trailing slashes
     * @param prefix prefix to clean
     * @returns prefix without extra slashes
     */
    static thinPrefix(prefix: string): string;
}
export default WebSocketRouterGroup;
