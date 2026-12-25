import type { THttpMethods } from "../http";
import type { TCloseInterceptorHandlers, TGuardHandlers, TOpenInterceptorHandlers } from "../interfaces";
import type { THttpRouteModel } from "./httpRoute";
import { HttpRouter } from "./httpRouter";
/**
 * Collection of HTTP routers which finds the handler of a request
 */
export declare class HttpRouterGroup {
    #private;
    /**
     * Adds routers to the group, a router with an alias which already exists is skipped
     * @param routers routers to add
     * @returns this group
     */
    add(...routers: Array<HttpRouter>): this;
    /**
     * Finds the first declared route which matches a path and a method
     * @param target request to match
     * @param target.pathname path of the request, extra slashes are ignored
     * @param target.method method of the request
     * @returns handler, parameters, guards and interceptors of the route, or null when nothing matches
     */
    find({ pathname, method }: {
        pathname: string;
        method: THttpMethods;
    }): Readonly<{
        parameters: Record<string, string | undefined>;
        model: THttpRouteModel;
        guardHandlers: TGuardHandlers;
        openInterceptorHandlers: TOpenInterceptorHandlers;
        closeInterceptorHandlers: TCloseInterceptorHandlers;
    }> | null;
}
