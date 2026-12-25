import type { ICustomValidator, TApplicationOptions, TPreLaunch } from "../interfaces";
import type { TConstructor } from "../utils";
/**
 * Entry point of a Bool application.
 * Resolves a container or module class into routes, then serves HTTP and webSocket requests with Bun.
 * @template TRootClass type of the root class
 */
export declare class Application<TRootClass extends Object = Object> {
    #private;
    private readonly classConstructor;
    private readonly options;
    /**
     * Checks the root class and prepares the options, nothing is resolved until `preLaunch`.
     * Throws when the class is not a container or module.
     * @param classConstructor root class, decorated with `@Container()` or `@Module()`
     * @param options options of the application
     */
    constructor(classConstructor: TConstructor<TRootClass>, options: TApplicationOptions);
    /**
     * Creates an application and resolves all of its modules, without listening on a port
     * @template TRootClass type of the root class
     * @param classConstructor root class, decorated with `@Container()` or `@Module()`
     * @param options options of the application
     * @returns application which is ready to listen
     */
    static create<TRootClass extends Object = Object>(classConstructor: TConstructor<TRootClass>, options: TApplicationOptions): Promise<Application<TRootClass>>;
    /**
     * Sets the validator which checks every argument with a validation schema
     * @param validator validator to use, it replaces the current one
     */
    useValidator(validator: ICustomValidator): void;
    /**
     * Resolves the root class into middlewares and routers.
     * The result is kept, so the next calls return it without resolving again.
     * @returns middlewares, routers and webSocket handlers of the application
     */
    preLaunch(): Promise<NonNullable<TPreLaunch>>;
    /**
     * Starts the Bun server on the port of the options and keeps it for the webSocket handlers
     * @returns promise which resolves when the server has started
     */
    listen(): Promise<void>;
    /**
     * Builds the response body which fits the `Content-Type` header, plain text by default.
     * Without a status, the response is 200 with data and 204 when the data is undefined or null.
     * Other falsy data, such as 0, false and an empty string, is sent as it is.
     * Throws when the data does not fit binary or form data content.
     * @param options values of the response
     * @param options.status status code of the response
     * @param options.statusText not used, the text always comes from the status code
     * @param options.headers headers of the response
     * @param options.data result of the handler
     * @returns response to send
     */
    private serializeResponse;
    /**
     * Adds the headers which every response has
     * @param response response to change
     * @returns the same response
     */
    private finalizeResponse;
}
