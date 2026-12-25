import type { THttpMethods } from "../http";
import type {
    TCloseInterceptorHandlers,
    TGuardHandlers,
    TOpenInterceptorHandlers
} from "../interfaces";
import type { THttpRouteModel } from "./httpRoute";

import { HttpRouter } from "./httpRouter";
import { HttpRouteTree } from "./httpRouteTree";

/**
 * Collection of HTTP routers which finds the handler of a request
 */
export class HttpRouterGroup {
    #routers: Map<string, HttpRouter> = new Map();
    #tree: HttpRouteTree | undefined;
    #treeRevision = -1;

    /**
     * Adds routers to the group, a router with an alias which already exists is skipped
     * @param routers routers to add
     * @returns this group
     */
    public add(...routers: Array<HttpRouter>) {
        for (const router of routers) {
            if (this.#routers.has(router.alias)) {
                continue;
            }

            this.#routers.set(router.alias, router);
            this.#tree = undefined;
        }

        return this;
    }

    /**
     * Finds the first declared route which matches a path and a method
     * @param target request to match
     * @param target.pathname path of the request, extra slashes are ignored
     * @param target.method method of the request
     * @returns handler, parameters, guards and interceptors of the route, or null when nothing matches
     */
    public find({ pathname, method }: { pathname: string; method: THttpMethods }): Readonly<{
        parameters: Record<string, string | undefined>;
        model: THttpRouteModel;
        guardHandlers: TGuardHandlers;
        openInterceptorHandlers: TOpenInterceptorHandlers;
        closeInterceptorHandlers: TCloseInterceptorHandlers;
    }> | null {
        const path = pathname.replace(/\/{2,}/g, "/").replace(/^\/|\/$/g, "");

        for (const { route, router } of this.#getTree().candidates(path)) {
            const result = router.hasPrefixOf(path) && route.exec({ pathname: path, method });

            if (result) {
                return Object.freeze({ ...result, ...router.pipes });
            }
        }

        return null;
    }

    /**
     * Builds the tree on the first request, then again only when routes are added
     * @returns tree of every route in this group
     */
    #getTree() {
        if (!this.#tree || this.#treeRevision !== HttpRouter.revision) {
            this.#tree = new HttpRouteTree(this.#routers.values());
            this.#treeRevision = HttpRouter.revision;
        }

        return this.#tree;
    }
}
