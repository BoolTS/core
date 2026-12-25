import type { TArgumentsMetadataCollection } from "../decorators/arguments";
import type { THttpMethods } from "../http";
export type THttpRouteModel<T = unknown> = Readonly<{
    class: new (...args: Array<unknown>) => T;
    funcName: string | symbol;
    func: (...args: Array<unknown>) => unknown;
    argumentsMetadata: TArgumentsMetadataCollection;
}>;
/**
 * One HTTP path, with one handler for each method
 */
export declare class HttpRoute {
    #private;
    readonly alias: string;
    /**
     * Creates a route and compiles its path to a URLPattern.
     * Throws when the path is not a valid pattern.
     * @param options values of the route
     * @param options.alias path of the route, with URLPattern syntax
     */
    constructor({ alias }: {
        alias: string;
    });
    /**
     * Checks if a path matches the route, whatever the method is
     * @param target request to match
     * @param target.pathname path of the request
     * @returns true when the path matches, false when it does not or when matching fails
     */
    test({ pathname }: {
        pathname: string;
    }): boolean;
    /**
     * Matches a request and reads its parameters with URLPattern
     * @param target request to match
     * @param target.pathname path of the request
     * @param target.method method of the request
     * @returns parameters and handler, or null when the path does not match, the method has no handler or matching fails
     */
    exec({ pathname, method }: {
        pathname: string;
        method: THttpMethods;
    }): Readonly<{
        parameters: Record<string, string | undefined>;
        model: THttpRouteModel;
    }> | null;
    /**
     * Registers the handler of the GET method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    get({ model }: {
        model: THttpRouteModel;
    }): this;
    /**
     * Registers the handler of the POST method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    post({ model }: {
        model: THttpRouteModel;
    }): this;
    /**
     * Registers the handler of the PUT method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    put({ model }: {
        model: THttpRouteModel;
    }): this;
    /**
     * Registers the handler of the DELETE method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    delete({ model }: {
        model: THttpRouteModel;
    }): this;
    /**
     * Registers the handler of the CONNECT method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    connect({ model }: {
        model: THttpRouteModel;
    }): this;
    /**
     * Registers the handler of the OPTIONS method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    options({ model }: {
        model: THttpRouteModel;
    }): this;
    /**
     * Registers the handler of the TRACE method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    trace({ model }: {
        model: THttpRouteModel;
    }): this;
    /**
     * Registers the handler of the PATCH method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    patch({ model }: {
        model: THttpRouteModel;
    }): this;
    /**
     * Removes duplicated, leading and trailing slashes
     * @param alias path to clean
     * @returns path without extra slashes
     */
    private _thinAlias;
    /**
     * Builds the path where every parameter without a regular expression gets `(.*?)`
     * @returns path with a regular expression after each parameter name
     */
    get _fullPath(): string;
    /**
     * Builds the path where parameter names are replaced by what follows them, or by `(.*?)`
     * @returns path without parameter names
     */
    get _filteredPath(): string;
}
export default HttpRoute;
