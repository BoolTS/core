import type { TWebSocketEventHandlerMetadata } from "../decorators";
import type { WebSocketRoute } from "./webSocketRoute";

/**
 * Group of event routes which share the path of one webSocket class
 */
export class WebSocketRouter {
    public readonly alias: string;
    public readonly routes: Array<WebSocketRoute> = [];

    /**
     * Creates a router for one webSocket path
     * @param rawAlias path of the webSocket, its extra slashes are removed to make the alias
     */
    constructor(public readonly rawAlias: string = "/") {
        this.alias = WebSocketRouter.thinAlias(rawAlias);
    }

    /**
     * Adds event routes to the router, a route which is already in the router is skipped
     * @param routes event routes to add
     * @returns this router
     */
    public addRoutes(...routes: Array<WebSocketRoute>): ThisType<WebSocketRouter> {
        for (const route of routes) {
            if (!this.routes.includes(route)) {
                this.routes.push(route);
            }
        }

        return this;
    }

    /**
     * Sets the instance which every handler in the router uses as `this`
     * @param instance instance of the webSocket class
     * @returns this router
     */
    public bind(instance: Object): ThisType<WebSocketRouter> {
        for (const route of this.routes) {
            route.bind(instance);
        }

        return this;
    }

    /**
     * Collects the handlers of every route in the router
     * @returns map from `alias:::eventName` to the metadata of the handler
     */
    public execute(): Map<string, TWebSocketEventHandlerMetadata> {
        const map = new Map<string, TWebSocketEventHandlerMetadata>();

        for (const route of this.routes) {
            map.set(`${this.alias}:::${route.eventName}`, route.execute());
        }

        return map;
    }

    /**
     * Removes duplicated, leading and trailing slashes
     * @param alias path to clean
     * @returns path without extra slashes
     */
    public static thinAlias(alias: string): string {
        return alias
            .replace(new RegExp("[/]{2,}", "g"), "/")
            .replace(new RegExp("^[/]|[/]$", "g"), "");
    }
}

export default WebSocketRouter;
