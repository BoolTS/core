import type { HttpRoute } from "./httpRoute";
import type { HttpRouter } from "./httpRouter";
type TEntry = Readonly<{
    order: number;
    route: HttpRoute;
    router: HttpRouter;
    isExact: boolean;
}>;
/**
 * Narrows down the routes which may match a path.
 * Matching and parameters are always left to URLPattern.
 */
export declare class HttpRouteTree {
    #private;
    /**
     * Builds the tree from every route of the given routers
     * @param routers routers in declared order
     */
    constructor(routers: Iterable<HttpRouter>);
    /**
     * Finds the routes which may match a path.
     * Returns every route when URLPattern would change the segments of the path,
     * such as dot segments, backslashes or spaces. The path of a parsed URL never needs this.
     * @param path path without duplicated, leading and trailing slashes
     * @returns routes which may match, in declared order
     */
    candidates(path: string): ReadonlyArray<TEntry>;
}
export default HttpRouteTree;
