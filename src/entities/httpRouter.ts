import type {
    TCloseInterceptorHandlers,
    TGuardHandlers,
    TOpenInterceptorHandlers
} from "../interfaces";

import HttpRoute from "./httpRoute";

/**
 * Group of HTTP routes which share the path and the pipes of one controller or webSocket
 */
export class HttpRouter {
    static #revision = 0;

    /**
     * Changes whenever a route is added to any router
     * @returns number of routes added so far
     */
    public static get revision() {
        return HttpRouter.#revision;
    }

    public readonly alias: string;

    #routes: Map<string, HttpRoute> = new Map();
    #staticPrefix: string | undefined;
    #guardHandlers: TGuardHandlers;
    #openInterceptorHandlers: TOpenInterceptorHandlers;
    #closeInterceptorHandlers: TCloseInterceptorHandlers;

    /**
     * Creates a router
     * @param options values of the router
     * @param options.alias path which all routes start with
     * @param options.guardHandlers guards to run before the handler
     * @param options.openInterceptorHandlers interceptors to run before the handler
     * @param options.closeInterceptorHandlers interceptors to run after the handler
     */
    constructor({
        alias,
        guardHandlers: guards = [],
        openInterceptorHandlers = [],
        closeInterceptorHandlers = []
    }: {
        alias: string;
        guardHandlers?: TGuardHandlers;
        openInterceptorHandlers?: TOpenInterceptorHandlers;
        closeInterceptorHandlers?: TCloseInterceptorHandlers;
    }) {
        this.alias = this._thinAlias(alias);
        this.#staticPrefix = /^[\w\-~/]+$/.test(this.alias) ? `${this.alias}/` : undefined;
        this.#guardHandlers = guards;
        this.#openInterceptorHandlers = openInterceptorHandlers;
        this.#closeInterceptorHandlers = closeInterceptorHandlers;
    }

    /**
     * Finds the route of a path, or creates it when it does not exist
     * @param options values of the route
     * @param options.alias path of the route, relative to the alias of the router
     * @returns the existing or new route
     */
    public route({ alias }: { alias: string }) {
        const thinAlias = this._thinAlias(`${this.alias}/${alias}`);
        const route = this.#routes.get(thinAlias);
        const newRoute = !route ? new HttpRoute({ alias: `${this.alias}/${alias}` }) : route;

        if (!route) {
            this.#routes.set(thinAlias, newRoute);
            HttpRouter.#revision++;
        }

        return newRoute;
    }

    /**
     * Checks if routes of this router may match a path.
     * A static alias must be a prefix of the path, an empty or dynamic alias is left to its routes.
     * @param path path without duplicated, leading and trailing slashes
     * @returns false when no route of this router can match
     */
    public hasPrefixOf(path: string) {
        return (
            this.#staticPrefix === undefined ||
            path === this.alias ||
            path.startsWith(this.#staticPrefix)
        );
    }

    /**
     * Removes duplicated, leading and trailing slashes
     * @param alias path to clean
     * @returns path without extra slashes
     */
    private _thinAlias(alias: string) {
        return alias
            .replace(new RegExp("[/]{2,}", "g"), "/")
            .replace(new RegExp("^[/]|[/]$", "g"), "");
    }

    /**
     * Gives access to the routes of the router
     * @returns map from the full path to its route, in declared order
     */
    get routes() {
        return this.#routes;
    }

    /**
     * Lists the guards and interceptors of the router
     * @returns frozen object with a copy of each list
     */
    get pipes() {
        return Object.freeze({
            guardHandlers: [...this.#guardHandlers],
            openInterceptorHandlers: [...this.#openInterceptorHandlers],
            closeInterceptorHandlers: [...this.#closeInterceptorHandlers]
        });
    }
}

export default HttpRouter;
