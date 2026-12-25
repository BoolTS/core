import type { TArgumentsMetadataCollection } from "../decorators/arguments";
import type { THttpMethods } from "../http";

import { Logger } from "./logger";

export type THttpRouteModel<T = unknown> = Readonly<{
    class: new (...args: Array<unknown>) => T;
    funcName: string | symbol;
    func: (...args: Array<unknown>) => unknown;
    argumentsMetadata: TArgumentsMetadataCollection;
}>;

const BASE_URL = "https://www.booljs.com";

const logger = new Logger("Router");

/**
 * One HTTP path, with one handler for each method
 */
export class HttpRoute {
    public readonly alias: string;

    #map = new Map<THttpMethods, THttpRouteModel>();
    #urlPattern: URLPattern;

    /**
     * Creates a route and compiles its path to a URLPattern.
     * Throws when the path is not a valid pattern.
     * @param options values of the route
     * @param options.alias path of the route, with URLPattern syntax
     */
    constructor({ alias }: { alias: string }) {
        const thinAlias = this._thinAlias(alias);

        this.alias = thinAlias;
        this.#urlPattern = new URLPattern({
            pathname: thinAlias,
            baseURL: BASE_URL
        });
    }

    /**
     * Checks if a path matches the route, whatever the method is
     * @param target request to match
     * @param target.pathname path of the request
     * @returns true when the path matches, false when it does not or when matching fails
     */
    public test({ pathname }: { pathname: string }): boolean {
        try {
            return this.#urlPattern.test({
                pathname: this._thinAlias(pathname),
                baseURL: BASE_URL
            });
        } catch (error) {
            logger.error(error);

            return false;
        }
    }

    /**
     * Matches a request and reads its parameters with URLPattern
     * @param target request to match
     * @param target.pathname path of the request
     * @param target.method method of the request
     * @returns parameters and handler, or null when the path does not match, the method has no handler or matching fails
     */
    public exec({ pathname, method }: { pathname: string; method: THttpMethods }): Readonly<{
        parameters: Record<string, string | undefined>;
        model: THttpRouteModel;
    }> | null {
        try {
            const model = this.#map.get(method);

            if (!model) {
                return null;
            }

            const inferResult = this.#urlPattern.exec({
                pathname: this._thinAlias(pathname),
                baseURL: BASE_URL
            });

            if (!inferResult) {
                return null;
            }

            const parameters = inferResult.pathname.groups;

            return Object.freeze({
                parameters: parameters,
                model: model
            });
        } catch (error) {
            logger.error(error);

            return null;
        }
    }

    /**
     * Registers the handler of the GET method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    public get({ model }: { model: THttpRouteModel }) {
        const currenTHttpRouteModel = this.#map.get("GET");

        if (!currenTHttpRouteModel) {
            this.#map.set("GET", model);
        }

        return this;
    }

    /**
     * Registers the handler of the POST method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    public post({ model }: { model: THttpRouteModel }) {
        const currenTHttpRouteModel = this.#map.get("POST");

        if (!currenTHttpRouteModel) {
            this.#map.set("POST", model);
        }

        return this;
    }

    /**
     * Registers the handler of the PUT method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    public put({ model }: { model: THttpRouteModel }) {
        const currenTHttpRouteModel = this.#map.get("PUT");

        if (!currenTHttpRouteModel) {
            this.#map.set("PUT", model);
        }

        return this;
    }

    /**
     * Registers the handler of the DELETE method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    public delete({ model }: { model: THttpRouteModel }) {
        const currenTHttpRouteModel = this.#map.get("DELETE");

        if (!currenTHttpRouteModel) {
            this.#map.set("DELETE", model);
        }

        return this;
    }

    /**
     * Registers the handler of the CONNECT method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    public connect({ model }: { model: THttpRouteModel }) {
        const currenTHttpRouteModel = this.#map.get("CONNECT");

        if (!currenTHttpRouteModel) {
            this.#map.set("CONNECT", model);
        }

        return this;
    }

    /**
     * Registers the handler of the OPTIONS method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    public options({ model }: { model: THttpRouteModel }) {
        const currenTHttpRouteModel = this.#map.get("OPTIONS");

        if (!currenTHttpRouteModel) {
            this.#map.set("OPTIONS", model);
        }

        return this;
    }

    /**
     * Registers the handler of the TRACE method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    public trace({ model }: { model: THttpRouteModel }) {
        const currenTHttpRouteModel = this.#map.get("TRACE");

        if (!currenTHttpRouteModel) {
            this.#map.set("TRACE", model);
        }

        return this;
    }

    /**
     * Registers the handler of the PATCH method, the first registered handler is kept
     * @param options values of the handler
     * @param options.model handler with its class and arguments
     * @returns this route
     */
    public patch({ model }: { model: THttpRouteModel }) {
        const currenTHttpRouteModel = this.#map.get("PATCH");

        if (!currenTHttpRouteModel) {
            this.#map.set("PATCH", model);
        }

        return this;
    }

    /**
     * Removes duplicated, leading and trailing slashes
     * @param alias path to clean
     * @returns path without extra slashes
     */
    private _thinAlias(alias: string) {
        return alias
            .replace(/[/]{2,}/g, "/")
            .replace(/^[/]|[/]$/g, "");
    }

    /**
     * Builds the path where every parameter without a regular expression gets `(.*?)`
     * @returns path with a regular expression after each parameter name
     */
    get _fullPath(): string {
        const pathSplited = this.alias.split("/");

        const blockFiltered = pathSplited.map((value, index) => {
            let validateReg = new RegExp(":([a-z0-9A-Z_.-]{1,})(\\(.*?\\))", "g");

            if (!validateReg.test(value)) {
                validateReg = new RegExp(":([a-z0-9A-Z_.-]{1,})", "g");

                if (!validateReg.test(value)) {
                    return value;
                }

                return value.replace(validateReg, (value, index) => `${value}(.*?)`);
            }

            return value;
        });

        return blockFiltered.join("/");
    }

    /**
     * Builds the path where parameter names are replaced by what follows them, or by `(.*?)`
     * @returns path without parameter names
     */
    get _filteredPath(): string {
        const pathSplited = this.alias.split("/");

        const blockFiltered = pathSplited.map((value, index) => {
            let validateReg = new RegExp(":([a-z0-9A-Z_.-]{1,})((.*?))", "g");

            if (!validateReg.test(value)) {
                validateReg = new RegExp(":([a-z0-9A-Z_.-]{1,})", "g");

                if (!validateReg.test(value)) {
                    return value;
                }

                return value.replace(validateReg, (value, index) => "(.*?)");
            }

            return value.replace(validateReg, (subString, arg_01, arg_02) => arg_02);
        });

        return blockFiltered.join("/");
    }
}

export default HttpRoute;
