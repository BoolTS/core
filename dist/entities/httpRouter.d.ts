import type { TCloseInterceptorHandlers, TGuardHandlers, TOpenInterceptorHandlers } from "../interfaces";
import HttpRoute from "./httpRoute";
/**
 * Group of HTTP routes which share the path and the pipes of one controller or webSocket
 */
export declare class HttpRouter {
    #private;
    /**
     * Changes whenever a route is added to any router
     * @returns number of routes added so far
     */
    static get revision(): number;
    readonly alias: string;
    /**
     * Creates a router
     * @param options values of the router
     * @param options.alias path which all routes start with
     * @param options.guardHandlers guards to run before the handler
     * @param options.openInterceptorHandlers interceptors to run before the handler
     * @param options.closeInterceptorHandlers interceptors to run after the handler
     */
    constructor({ alias, guardHandlers: guards, openInterceptorHandlers, closeInterceptorHandlers }: {
        alias: string;
        guardHandlers?: TGuardHandlers;
        openInterceptorHandlers?: TOpenInterceptorHandlers;
        closeInterceptorHandlers?: TCloseInterceptorHandlers;
    });
    /**
     * Finds the route of a path, or creates it when it does not exist
     * @param options values of the route
     * @param options.alias path of the route, relative to the alias of the router
     * @returns the existing or new route
     */
    route({ alias }: {
        alias: string;
    }): HttpRoute;
    /**
     * Checks if routes of this router may match a path.
     * A static alias must be a prefix of the path, an empty or dynamic alias is left to its routes.
     * @param path path without duplicated, leading and trailing slashes
     * @returns false when no route of this router can match
     */
    hasPrefixOf(path: string): boolean;
    /**
     * Removes duplicated, leading and trailing slashes
     * @param alias path to clean
     * @returns path without extra slashes
     */
    private _thinAlias;
    /**
     * Gives access to the routes of the router
     * @returns map from the full path to its route, in declared order
     */
    get routes(): Map<string, HttpRoute>;
    /**
     * Lists the guards and interceptors of the router
     * @returns frozen object with a copy of each list
     */
    get pipes(): Readonly<{
        guardHandlers: Readonly<{
            class: import("..").IGuard;
            func: (...args: unknown[]) => import("../interfaces").TGuardReturn;
            funcName: "enforce";
            argumentsMetadata: import("..").TArgumentsMetadataCollection;
        }>[];
        openInterceptorHandlers: Readonly<{
            class: import("..").IInterceptor<unknown, unknown>;
            func: (...args: unknown[]) => unknown;
            funcName: "open";
            argumentsMetadata: import("..").TArgumentsMetadataCollection;
        }>[];
        closeInterceptorHandlers: Readonly<{
            class: import("..").IInterceptor<unknown, unknown>;
            func: (...args: unknown[]) => unknown;
            funcName: "close";
            argumentsMetadata: import("..").TArgumentsMetadataCollection;
        }>[];
    }>;
}
export default HttpRouter;
