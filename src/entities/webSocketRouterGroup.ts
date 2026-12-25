import type { TWebSocketEventHandlerMetadata } from "../decorators";
import type { WebSocketRouter } from "./webSocketRouter";

/**
 * Collection of every webSocket router in the application
 */
export class WebSocketRouterGroup {
    public readonly prefix: string;
    public readonly routers: Array<WebSocketRouter> = [];

    /**
     * Creates a group of webSocket routers
     * @param rawPrefix prefix of every router in the group, its extra slashes are removed
     */
    constructor(public readonly rawPrefix: string = "/") {
        this.prefix = WebSocketRouterGroup.thinPrefix(rawPrefix);
    }

    /**
     * Adds routers to the group, a router with an alias which already exists is skipped
     * @param routers routers to add
     * @returns this group
     */
    public addRouters(...routers: Array<WebSocketRouter>): ThisType<WebSocketRouterGroup> {
        for (const router of routers) {
            if (!this.routers.some(({ alias }) => alias === router.alias)) {
                this.routers.push(router);
            }
        }

        return this;
    }

    /**
     * Collects the handlers of every router in the group
     * @returns map from `/prefix/alias:::eventName` to the metadata of the handler
     */
    public execute(): Map<string, TWebSocketEventHandlerMetadata> {
        const map = new Map<string, TWebSocketEventHandlerMetadata>();

        for (const router of this.routers) {
            const routerMap = router.execute();

            for (const [routerKey, metadata] of routerMap.entries()) {
                map.set(
                    `/${WebSocketRouterGroup.thinPrefix(`${this.prefix}/${routerKey}`)}`,
                    metadata
                );
            }
        }

        return map;
    }

    /**
     * Removes duplicated, leading and trailing slashes
     * @param prefix prefix to clean
     * @returns prefix without extra slashes
     */
    public static thinPrefix(prefix: string): string {
        return prefix
            .replace(new RegExp("[/]{2,}", "g"), "/")
            .replace(new RegExp("^[/]|[/]$", "g"), "");
    }
}

export default WebSocketRouterGroup;
