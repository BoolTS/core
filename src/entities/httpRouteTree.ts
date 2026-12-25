import type { HttpRoute } from "./httpRoute";
import type { HttpRouter } from "./httpRouter";

type TEntry = Readonly<{
    order: number;
    route: HttpRoute;
    router: HttpRouter;
    isExact: boolean;
}>;

type TNode = {
    statics: Map<string, TNode>;
    parameter: TNode | undefined;
    entries: Array<TEntry>;
};

const STATIC_SEGMENT = /^[\w\-~.]+$/;
const PARAMETER_SEGMENT = /^:[a-zA-Z]\w*$/;
const DOT_SEGMENT = /(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i;
const RESERVED_CHARACTER = /[\\?#\u0000-\u0020]/;

/**
 * Creates an empty node
 * @returns node without children and entries
 */
const createNode = (): TNode => ({ statics: new Map(), parameter: undefined, entries: [] });

/**
 * Narrows down the routes which may match a path.
 * Matching and parameters are always left to URLPattern.
 */
export class HttpRouteTree {
    readonly #root = createNode();
    readonly #entries: Array<TEntry> = [];

    /**
     * Builds the tree from every route of the given routers
     * @param routers routers in declared order
     */
    constructor(routers: Iterable<HttpRouter>) {
        for (const router of routers) {
            for (const route of router.routes.values()) {
                this.#insert(router, route);
            }
        }
    }

    /**
     * Finds the routes which may match a path.
     * Returns every route when URLPattern would change the segments of the path,
     * such as dot segments, backslashes or spaces. The path of a parsed URL never needs this.
     * @param path path without duplicated, leading and trailing slashes
     * @returns routes which may match, in declared order
     */
    public candidates(path: string): ReadonlyArray<TEntry> {
        if (RESERVED_CHARACTER.test(path) || DOT_SEGMENT.test(path)) {
            return this.#entries;
        }

        const result: Array<TEntry> = [];

        this.#collect(this.#root, !path ? [] : path.split("/"), 0, result);

        return result.sort((a, b) => a.order - b.order);
    }

    /**
     * Adds a route at the deepest node which its plain segments can reach.
     * The entry is exact when all segments are plain, so the path must end at that node.
     * @param router router which owns the route
     * @param route route to add
     */
    #insert(router: HttpRouter, route: HttpRoute) {
        const segments = !route.alias ? [] : route.alias.split("/");
        const isNormalized = !DOT_SEGMENT.test(route.alias) && !route.alias.includes("\\");

        let node = this.#root;
        let depth = 0;

        for (; isNormalized && depth < segments.length; depth++) {
            const segment = segments[depth];

            if (STATIC_SEGMENT.test(segment)) {
                const child = node.statics.get(segment) ?? createNode();

                node.statics.set(segment, child);
                node = child;
            } else if (PARAMETER_SEGMENT.test(segment)) {
                node = node.parameter ??= createNode();
            } else {
                break;
            }
        }

        const entry: TEntry = {
            order: this.#entries.length,
            route,
            router,
            isExact: isNormalized && depth === segments.length
        };

        node.entries.push(entry);
        this.#entries.push(entry);
    }

    /**
     * Collects the entries of a node and of its children which follow the path
     * @param node node to start from
     * @param segments segments of the path
     * @param depth index of the segment to compare with the children of the node
     * @param result list which receives the entries, not sorted
     */
    #collect(node: TNode, segments: Array<string>, depth: number, result: Array<TEntry>) {
        for (const entry of node.entries) {
            if (!entry.isExact || depth === segments.length) {
                result.push(entry);
            }
        }

        if (depth === segments.length) {
            return;
        }

        const child = node.statics.get(segments[depth]);

        child && this.#collect(child, segments, depth + 1, result);
        node.parameter && this.#collect(node.parameter, segments, depth + 1, result);
    }
}

export default HttpRouteTree;
