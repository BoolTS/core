import type { Server, ServerWebSocket, WebSocketHandler } from "bun";
import type {
    TArgumentsMetadataCollection,
    TContainerMetadata,
    TControllerMetadata,
    TModuleMetadata,
    TWebSocketEventHandlerMetadata,
    TWebSocketMetadata,
    TWebSocketUpgradeData
} from "../decorators";
import type { THttpMethods } from "../http";
import type {
    IContext,
    IController,
    ICustomValidator,
    IGuard,
    IInterceptor,
    IMiddleware,
    IWebSocket,
    TApplicationOptions,
    TCloseInterceptorHandlers,
    TCloseInterceptorsPipe,
    TControllerPipe,
    TEndMiddlewareHandlers,
    TEndMiddlewaresPipe,
    TGuardHandlers,
    TGuardReturn,
    TGuardsPipe,
    TOpenInterceptorHandlers,
    TOpenInterceptorsPipe,
    TParamsType,
    TPipesEnforcerUnion,
    TPreLaunch,
    TResolutedOptions,
    TStartMiddlewareHandlers,
    TStartMiddlewaresPipe,
    TValidator
} from "../interfaces";
import type { TConstructor } from "../utils";

import { parse as QsParse } from "qs";
import { Objects } from "../constants";
import {
    argumentsKey,
    configKey,
    containerKey,
    contextArgsKey,
    controllerKey,
    httpServerArgsKey,
    moduleKey,
    paramArgsKey,
    paramsArgsKey,
    queryArgsKey,
    requestArgsKey,
    requestBodyArgsKey,
    requestHeaderArgsKey,
    requestHeadersArgsKey,
    responseBodyArgsKey,
    responseHeadersArgsKey,
    responseStatusArgsKey,
    responseStatusTextArgsKey,
    routeModelArgsKey,
    webSocketCloseCodeArgsKey,
    webSocketCloseReasonArgsKey,
    webSocketConnectionArgsKey,
    webSocketErrorArgsKey,
    webSocketKey,
    webSocketMessageArgsKey,
    webSocketServerArgsKey
} from "../constants/keys";
import {
    HttpClientError,
    httpMethods,
    httpMethodsStandardization,
    HttpServerError,
    jsonErrorInfer
} from "../http";
import type { TWebSocketPipe } from "../interfaces/@types";
import { ansiText, hasCallSignature, inferStatusText, isWebSocketUpgrade } from "../utils";
import { Context } from "./context";
import { HttpRouter } from "./httpRouter";
import { HttpRouterGroup } from "./httpRouterGroup";
import { Injector } from "./injector";
import { ValidationFailed } from "./validationFailed";
import { WebSocketRoute } from "./webSocketRoute";
import { WebSocketRouter } from "./webSocketRouter";
import { WebSocketRouterGroup } from "./webSocketRouterGroup";

/**
 * Entry point of a Bool application.
 * Resolves a container or module class into routes, then serves HTTP and webSocket requests with Bun.
 * @template TRootClass type of the root class
 */
export class Application<TRootClass extends Object = Object> {
    #preLaunchData: TPreLaunch;
    #type: "CONTAINER" | "MODULE";
    #resolutedOptions: TResolutedOptions;
    #customValidator: TValidator;
    #globalContext: Context = new Context();

    /**
     * Checks the root class and prepares the options, nothing is resolved until `preLaunch`.
     * Throws when the class is not a container or module.
     * @param classConstructor root class, decorated with `@Container()` or `@Module()`
     * @param options options of the application
     */
    constructor(
        private readonly classConstructor: TConstructor<TRootClass>,
        private readonly options: TApplicationOptions
    ) {
        const metadataKeys = Reflect.getOwnMetadataKeys(classConstructor);

        if (!metadataKeys.includes(containerKey) && !metadataKeys.includes(moduleKey)) {
            throw Error(
                `Can not detect! ${classConstructor.name} class is not a container or module.`
            );
        }

        this.#type = !metadataKeys.includes(containerKey) ? "MODULE" : "CONTAINER";

        this.#resolutedOptions = Object.freeze({
            allowLogsMethods: this.options?.log?.methods || [],
            staticOption: this.options.static,
            allowOrigins: !this.options.cors?.origins
                ? ["*"]
                : typeof this.options.cors.origins !== "string"
                  ? this.options.cors.origins.includes("*") || this.options.cors.origins.length < 1
                      ? ["*"]
                      : this.options.cors.origins
                  : [this.options.cors.origins !== "*" ? this.options.cors.origins : "*"],
            allowMethods: this.options.cors?.methods || httpMethods,
            allowCredentials: !this.options.cors?.credentials ? false : true,
            allowHeaders:
                !this.options.cors?.headers || this.options.cors.headers.includes("*")
                    ? ["*"]
                    : this.options.cors.headers,
            pipelineStrategy: (() => {
                switch (options.pipelineStrategy?.type) {
                    case "SIMPLE":
                        return Object.freeze({
                            startMiddlewares: "FIFO",
                            endMiddlewares: options.pipelineStrategy.targets?.middlewares || "FIFO",
                            openInterceptors: "FIFO",
                            closeInterceptors:
                                options.pipelineStrategy.targets?.interceptors || "FIFO"
                        });

                    default:
                        return Object.freeze({
                            startMiddlewares: "FIFO",
                            endMiddlewares: "FIFO",
                            openInterceptors: "FIFO",
                            closeInterceptors: "FIFO"
                        });
                }
            })()
        });
    }

    /**
     * Creates an application and resolves all of its modules, without listening on a port
     * @template TRootClass type of the root class
     * @param classConstructor root class, decorated with `@Container()` or `@Module()`
     * @param options options of the application
     * @returns application which is ready to listen
     */
    public static async create<TRootClass extends Object = Object>(
        classConstructor: TConstructor<TRootClass>,
        options: TApplicationOptions
    ) {
        const app = new Application(classConstructor, options);

        await app.preLaunch();

        return app;
    }

    /**
     * Sets the validator which checks every argument with a validation schema
     * @param validator validator to use, it replaces the current one
     */
    public useValidator(validator: ICustomValidator) {
        this.#customValidator = validator;
    }

    /**
     * Resolves the root class into middlewares and routers.
     * The result is kept, so the next calls return it without resolving again.
     * @returns middlewares, routers and webSocket handlers of the application
     */
    public async preLaunch(): Promise<NonNullable<TPreLaunch>> {
        if (this.#preLaunchData) {
            return this.#preLaunchData;
        }

        const {
            startMiddlewareHandlers,
            endMiddlewareHandlers,
            controllerRouterGroup,
            webSocketHttpRouterGroup,
            webSocketRouterGroup
        } =
            this.#type !== "MODULE"
                ? await this.#containerResolver({
                      containerClass: this.classConstructor,
                      prefix: this.options.prefix,
                      options: this.options
                  })
                : await this.#moduleResolver({
                      moduleClass: this.classConstructor,
                      prefix: this.options.prefix,
                      options: this.options
                  });

        const webSocketsMap = new Map<string, TWebSocketEventHandlerMetadata>();
        const webSocketMap = webSocketRouterGroup.execute();

        for (const [key, metadata] of webSocketMap.entries()) {
            webSocketsMap.set(key, metadata);
        }

        this.#preLaunchData = Object.freeze({
            startMiddlewareHandlers,
            endMiddlewareHandlers,
            controllerRouterGroup,
            webSocketHttpRouterGroup,
            webSocketRouterGroup,
            webSocketsMap: webSocketsMap
        });

        return this.#preLaunchData;
    }

    /**
     * Starts the Bun server on the port of the options and keeps it for the webSocket handlers
     * @returns promise which resolves when the server has started
     */
    public async listen() {
        const server = Bun.serve<TWebSocketUpgradeData>({
            port: this.options.port,
            idleTimeout:
                typeof this.options.idleTimeoutInSeconds !== "number" ||
                this.options.idleTimeoutInSeconds <= 0
                    ? undefined
                    : this.options.idleTimeoutInSeconds,
            fetch: this.#rootFetch.bind(this),
            websocket: await this.#rootWebSocket.bind(this)()
        });

        this.#globalContext.set(webSocketServerArgsKey, server);
    }

    /**
     * Handles every request of the server: sets the CORS headers, checks the method,
     * then goes to the preflight response, the webSocket upgrade, the static files or the controllers.
     * Errors become JSON responses, and the request is logged when its method is in the log options.
     * A request with an invalid `Host` header gets a 400 response.
     * Unexpected errors go to the console, the client only sees their details in debug mode.
     * @param request request to handle
     * @param server Bun server which received the request
     * @returns response of the request, or undefined when it is upgraded to a webSocket
     */
    async #rootFetch(request: Request, server: Server<TWebSocketUpgradeData>) {
        const {
            allowLogsMethods,
            allowOrigins,
            allowMethods,
            allowHeaders,
            allowCredentials,
            staticOption
        } = this.#resolutedOptions;

        const {
            startMiddlewareHandlers,
            endMiddlewareHandlers,
            controllerRouterGroup,
            webSocketHttpRouterGroup
        } = await this.preLaunch();

        if (!URL.canParse(request.url)) {
            return this.finalizeResponse(
                new Response(undefined, Objects.clientErrorStatuses.BAD_REQUEST)
            );
        }

        const start = performance.now(),
            url = new URL(request.url),
            origin = request.headers.get("origin") || "*",
            method = request.method.toUpperCase(),
            responseHeaders = new Headers();

        const context = new Context()
            .setOptions({ isStatic: true })
            .set(httpServerArgsKey, server)
            .set(requestArgsKey, request)
            .set(requestHeaderArgsKey, request.headers)
            .set(responseHeadersArgsKey, responseHeaders);

        try {
            if (allowCredentials) {
                responseHeaders.set("Access-Control-Allow-Credentials", "true");
            }

            responseHeaders.set(
                "Access-Control-Allow-Origin",
                allowOrigins.includes("*")
                    ? "*"
                    : !allowOrigins.includes(origin)
                      ? allowOrigins[0]
                      : origin
            );

            if (!allowOrigins.includes("*")) {
                responseHeaders.set("Vary", "Origin");
            }

            responseHeaders.set("Access-Control-Allow-Methods", allowMethods.join(", "));
            responseHeaders.set("Access-Control-Allow-Headers", allowHeaders.join(", "));

            const validateRequestMethod = httpMethodsStandardization(method);

            if (!validateRequestMethod || !allowMethods.includes(method)) {
                return this.finalizeResponse(
                    new Response(undefined, {
                        ...Objects.clientErrorStatuses.METHOD_NOT_ALLOWED,
                        headers: responseHeaders
                    })
                );
            }

            if (request.method.toUpperCase() === "OPTIONS") {
                return this.finalizeResponse(
                    allowOrigins.includes("*") || allowOrigins.includes(origin)
                        ? new Response(undefined, {
                              ...Objects.successfulStatuses.NO_CONTENT,
                              headers: responseHeaders
                          })
                        : new Response(undefined, {
                              ...Objects.clientErrorStatuses.EXPECTATION_FAILED,
                              headers: responseHeaders
                          })
                );
            }

            const query = this.#parseQuery(url);

            context.set(queryArgsKey, query);

            const isUpgradable = isWebSocketUpgrade(request);

            if (isUpgradable) {
                if (!this.#isAllowedWebSocketOrigin(request, url)) {
                    return this.finalizeResponse(
                        new Response(undefined, {
                            ...Objects.clientErrorStatuses.FORBIDDEN,
                            headers: responseHeaders
                        })
                    );
                }

                return await this.#webSocketFetcher({
                    request: request,
                    server: server,
                    context: context,
                    url: url,
                    query: query,
                    method: method,
                    responseHeaders: responseHeaders,
                    httpRouterGroup: webSocketHttpRouterGroup,
                    startMiddlewareHandlers: startMiddlewareHandlers,
                    endMiddlewareHandlers: endMiddlewareHandlers
                });
            }

            if (staticOption) {
                const staticResult = await this.#staticFetcher({
                    url: url,
                    responseHeaders: responseHeaders,
                    path: staticOption.path,
                    headers: staticOption.headers,
                    cacheTimeInSeconds: staticOption.cacheTimeInSeconds
                });

                if (staticResult instanceof Response) {
                    return staticResult;
                }
            }

            return await this.#httpFetcher({
                url: url,
                method: method,
                context: context,
                httpRouterGroup: controllerRouterGroup,
                startMiddlewareHandlers: startMiddlewareHandlers,
                endMiddlewareHandlers: endMiddlewareHandlers
            });
        } catch (error) {
            const isHttpError = error instanceof HttpClientError || error instanceof HttpServerError;

            if (this.options.debug || !isHttpError) {
                console.error(error);
            }

            return this.finalizeResponse(
                jsonErrorInfer(
                    this.options.debug || isHttpError
                        ? error
                        : new HttpServerError({ httpCode: 500 }),
                    responseHeaders
                )
            );
        } finally {
            if (allowLogsMethods.includes(method as (typeof allowLogsMethods)[number])) {
                const end = performance.now();
                const responseStatus = context.get(responseStatusArgsKey, { isStatic: false });
                const inferedResponseStatus =
                    typeof responseStatus !== "number" || !responseStatus ? 0 : responseStatus;
                const pathname = ansiText(url.pathname, { color: "blue" });
                const convertedPID = `${Bun.color("yellow", "ansi")}${process.pid}`;
                const convertedMethod = ansiText(` ${request.method} `, {
                    color: "yellow",
                    backgroundColor: "blue"
                });
                const convertedReqIp = ansiText(
                    `${
                        request.headers.get("x-forwarded-for") ||
                        request.headers.get("x-real-ip") ||
                        server.requestIP(request)?.address ||
                        "<Unknown>"
                    }`,
                    {
                        color: "yellow"
                    }
                );
                const timeInMs = Math.round((end - start + Number.EPSILON) * 10 ** 2) / 10 ** 2;
                const convertedTime = ansiText(
                    ` ${timeInMs}ms `.padStart(10),
                    (() => {
                        if (timeInMs >= 500) {
                            return {
                                color: "white",
                                backgroundColor: "red"
                            };
                        }
                        if (timeInMs >= 300) {
                            return {
                                color: "black",
                                backgroundColor: "yellow"
                            };
                        } else {
                            return {
                                color: "white",
                                backgroundColor: "blue"
                            };
                        }
                    })()
                );
                const convertedResponseStatus = ansiText(
                    ` ${inferedResponseStatus} `.padStart(5),
                    (() => {
                        if (inferedResponseStatus >= 100 && inferedResponseStatus < 200)
                            return {
                                color: "white",
                                backgroundColor: "cyan"
                            };
                        else if (inferedResponseStatus >= 200 && inferedResponseStatus < 300)
                            return {
                                color: "white",
                                backgroundColor: "blue"
                            };
                        else if (inferedResponseStatus >= 300 && inferedResponseStatus < 400)
                            return {
                                color: "black",
                                backgroundColor: "magenta"
                            };
                        else if (inferedResponseStatus >= 400 && inferedResponseStatus < 500)
                            return {
                                color: "black",
                                backgroundColor: "yellow"
                            };
                        else if (inferedResponseStatus >= 500 && inferedResponseStatus < 600)
                            return {
                                color: "white",
                                backgroundColor: "red"
                            };
                        else
                            return {
                                color: "black",
                                backgroundColor: "gray"
                            };
                    })()
                );

                console.info(
                    [
                        `PID: ${convertedPID}`,
                        `Method: ${convertedMethod}`,
                        `Time: ${convertedTime}`,
                        typeof responseStatus !== "number" || !responseStatus
                            ? undefined
                            : `Status: ${convertedResponseStatus}`,
                        `IP: ${convertedReqIp}`,
                        pathname
                    ]
                        .filter((x) => !!x)
                        .join(" - ")
                );
            }
        }
    }

    /**
     * Parses the query string with the options of the application.
     * Throws a 400 error when the query exceeds a limit of the parser.
     * @param url parsed URL of the request
     * @returns parsed query
     */
    #parseQuery(url: URL) {
        try {
            return QsParse(url.searchParams.toString(), this.options.queryParser);
        } catch (error) {
            if (!(error instanceof RangeError)) {
                throw error;
            }

            throw new HttpClientError({ httpCode: 400, message: error.message });
        }
    }

    /**
     * Checks if a page may open a webSocket, because browsers do not apply CORS to webSockets.
     * Requests without an `Origin` header do not come from a browser page, so they are allowed.
     * @param request upgrade request
     * @param url parsed URL of the request
     * @returns true when the origin is in the CORS options or has the same host as the request
     */
    #isAllowedWebSocketOrigin(request: Request, url: URL) {
        const { allowOrigins } = this.#resolutedOptions;
        const origin = request.headers.get("origin");

        return (
            !origin ||
            allowOrigins.includes("*") ||
            allowOrigins.includes(origin) ||
            (URL.canParse(origin) && new URL(origin).host === url.host)
        );
    }

    /**
     * Creates the webSocket handlers of the Bun server.
     * Each event looks up its handler by path, resolves the arguments and calls it.
     * Errors go to the error handler of the same path, or to the console when there is none.
     * @template T type of the data attached to a connection
     * @returns handlers of the open, close, message, drain, ping, pong and error events
     */
    async #rootWebSocket<T extends TWebSocketUpgradeData = TWebSocketUpgradeData>(): Promise<
        WebSocketHandler<T>
    > {
        const { webSocketsMap } = await this.preLaunch();

        const handleError = async (error: unknown, connection: ServerWebSocket<T>) => {
            try {
                const pathnameKey = `${connection.data.pathname}:::error`;
                const handlerMetadata = webSocketsMap.get(pathnameKey);

                if (!handlerMetadata) {
                    console.error(error);

                    return;
                }

                const argumentsMetadata = handlerMetadata.arguments || {};
                const args: Array<unknown> = [];

                for (const argumentMetadata of Object.values(argumentsMetadata)) {
                    switch (argumentMetadata.type) {
                        case webSocketConnectionArgsKey:
                            args[argumentMetadata.index] = connection;
                            break;
                        case webSocketServerArgsKey:
                            args[argumentMetadata.index] =
                                this.#globalContext.get(webSocketServerArgsKey);
                            break;
                        case webSocketErrorArgsKey:
                            args[argumentMetadata.index] = error;
                            break;
                    }
                }

                await handlerMetadata.descriptor.value(...args);
            } catch (handlerError) {
                console.error(handlerError);
            }
        };

        return {
            open: async (connection: ServerWebSocket<T>) => {
                try {
                    const pathnameKey = `${connection.data.pathname}:::open`;
                    const handlerMetadata = webSocketsMap.get(pathnameKey);

                    if (!handlerMetadata) {
                        return;
                    }

                    const argumentsMetadata = handlerMetadata.arguments || {};
                    const args: Array<unknown> = [];

                    for (const argumentMetadata of Object.values(argumentsMetadata)) {
                        switch (argumentMetadata.type) {
                            case webSocketConnectionArgsKey:
                                args[argumentMetadata.index] = connection;
                                break;
                            case webSocketServerArgsKey:
                                args[argumentMetadata.index] =
                                    this.#globalContext.get(webSocketServerArgsKey);
                                break;
                        }
                    }

                    await handlerMetadata.descriptor.value(...args);
                } catch (error) {
                    await handleError(error, connection);
                }
            },
            close: async (connection, code, reason) => {
                try {
                    const pathnameKey = `${connection.data.pathname}:::close`;
                    const handlerMetadata = webSocketsMap.get(pathnameKey);

                    if (!handlerMetadata) {
                        return;
                    }

                    const argumentsMetadata = handlerMetadata.arguments || {};
                    const args: Array<unknown> = [];

                    for (const argumentMetadata of Object.values(argumentsMetadata)) {
                        switch (argumentMetadata.type) {
                            case webSocketConnectionArgsKey:
                                args[argumentMetadata.index] = connection;
                                break;
                            case webSocketCloseCodeArgsKey:
                                args[argumentMetadata.index] = code;
                                break;
                            case webSocketCloseReasonArgsKey:
                                args[argumentMetadata.index] = reason;
                                break;
                            case webSocketServerArgsKey:
                                args[argumentMetadata.index] =
                                    this.#globalContext.get(webSocketServerArgsKey);
                                break;
                        }
                    }

                    await handlerMetadata.descriptor.value(...args);
                } catch (error) {
                    await handleError(error, connection);
                }
            },
            message: async (connection: ServerWebSocket<T>, message) => {
                try {
                    const pathnameKey = `${connection.data.pathname}:::message`;
                    const handlerMetadata = webSocketsMap.get(pathnameKey);

                    if (!handlerMetadata) {
                        return;
                    }

                    const argumentsMetadata = handlerMetadata.arguments || {};
                    const args: Array<unknown> = [];

                    for (const argumentMetadata of Object.values(argumentsMetadata)) {
                        switch (argumentMetadata.type) {
                            case webSocketConnectionArgsKey:
                                args[argumentMetadata.index] = connection;
                                break;
                            case webSocketMessageArgsKey:
                                args[argumentMetadata.index] = !argumentMetadata.validationSchema
                                    ? message
                                    : await this.#argumentsResolver({
                                          context: this.#globalContext,
                                          data: message,
                                          validationSchema: argumentMetadata.validationSchema,
                                          argumentIndex: argumentMetadata.index,
                                          funcName: handlerMetadata.methodName
                                      });
                                break;
                            case webSocketServerArgsKey:
                                args[argumentMetadata.index] =
                                    this.#globalContext.get(webSocketServerArgsKey);
                                break;
                        }
                    }

                    await handlerMetadata.descriptor.value(...args);
                } catch (error) {
                    await handleError(error, connection);
                }
            },
            drain: async (connection: ServerWebSocket<T>) => {
                try {
                    const pathnameKey = `${connection.data.pathname}:::drain`;
                    const handlerMetadata = webSocketsMap.get(pathnameKey);

                    if (!handlerMetadata) {
                        return;
                    }

                    const argumentsMetadata = handlerMetadata.arguments || {};
                    const args: Array<unknown> = [];

                    for (const argumentMetadata of Object.values(argumentsMetadata)) {
                        switch (argumentMetadata.type) {
                            case webSocketConnectionArgsKey:
                                args[argumentMetadata.index] = connection;
                                break;
                            case webSocketServerArgsKey:
                                args[argumentMetadata.index] =
                                    this.#globalContext.get(webSocketServerArgsKey);
                                break;
                        }
                    }

                    await handlerMetadata.descriptor.value(...args);
                } catch (error) {
                    await handleError(error, connection);
                }
            },
            ping: async (connection: ServerWebSocket<T>, data) => {
                try {
                    const pathnameKey = `${connection.data.pathname}:::ping`;
                    const handlerMetadata = webSocketsMap.get(pathnameKey);

                    if (!handlerMetadata) {
                        return;
                    }

                    const argumentsMetadata = handlerMetadata.arguments || {};
                    const args: Array<unknown> = [];

                    for (const argumentMetadata of Object.values(argumentsMetadata)) {
                        switch (argumentMetadata.type) {
                            case webSocketConnectionArgsKey:
                                args[argumentMetadata.index] = connection;
                                break;
                            case webSocketMessageArgsKey:
                                args[argumentMetadata.index] = !argumentMetadata.validationSchema
                                    ? data
                                    : await this.#argumentsResolver({
                                          context: this.#globalContext,
                                          data: data,
                                          validationSchema: argumentMetadata.validationSchema,
                                          argumentIndex: argumentMetadata.index,
                                          funcName: handlerMetadata.methodName
                                      });
                                break;
                            case webSocketServerArgsKey:
                                args[argumentMetadata.index] =
                                    this.#globalContext.get(webSocketServerArgsKey);
                                break;
                        }
                    }

                    await handlerMetadata.descriptor.value(...args);
                } catch (error) {
                    await handleError(error, connection);
                }
            },
            pong: async (connection: ServerWebSocket<T>, data) => {
                try {
                    const pathnameKey = `${connection.data.pathname}:::pong`;
                    const handlerMetadata = webSocketsMap.get(pathnameKey);

                    if (!handlerMetadata) {
                        return;
                    }

                    const argumentsMetadata = handlerMetadata.arguments || {};
                    const args: Array<unknown> = [];

                    for (const argumentMetadata of Object.values(argumentsMetadata)) {
                        switch (argumentMetadata.type) {
                            case webSocketConnectionArgsKey:
                                args[argumentMetadata.index] = connection;
                                break;
                            case webSocketMessageArgsKey:
                                args[argumentMetadata.index] = !argumentMetadata.validationSchema
                                    ? data
                                    : await this.#argumentsResolver({
                                          context: this.#globalContext,
                                          data: data,
                                          validationSchema: argumentMetadata.validationSchema,
                                          argumentIndex: argumentMetadata.index,
                                          funcName: handlerMetadata.methodName
                                      });
                                break;
                            case webSocketServerArgsKey:
                                args[argumentMetadata.index] =
                                    this.#globalContext.get(webSocketServerArgsKey);
                                break;
                        }
                    }

                    await handlerMetadata.descriptor.value(...args);
                } catch (error) {
                    await handleError(error, connection);
                }
            },
            error: (error, connection) => handleError(error, connection)
        } satisfies WebSocketHandler<T>;
    }

    /**
     * Handles a webSocket upgrade request.
     * Runs start middlewares, guards, open interceptors, the upgrade, close interceptors, then end middlewares.
     * When a step fails, close interceptors (if they were opened) and end middlewares still run.
     * @param options values of the request
     * @param options.request request to upgrade
     * @param options.server Bun server which upgrades the request
     * @param options.context context of the request
     * @param options.url parsed URL of the request
     * @param options.query parsed query of the request, not used by this function
     * @param options.method method of the request
     * @param options.responseHeaders headers of the response
     * @param options.httpRouterGroup group which holds the upgrade routes
     * @param options.startMiddlewareHandlers middlewares to run first
     * @param options.endMiddlewareHandlers middlewares to run last
     * @returns undefined when the request is upgraded, otherwise a 404, 401, 403 or 500 response
     */
    async #webSocketFetcher({
        request,
        server,
        context,
        url,
        method,
        responseHeaders,
        httpRouterGroup,
        startMiddlewareHandlers,
        endMiddlewareHandlers
    }: Required<{
        server: Server<TWebSocketUpgradeData>;
        request: Request;
        context: Context;
        url: URL;
        query: ReturnType<typeof QsParse>;
        method: THttpMethods;
        responseHeaders: Headers;
        httpRouterGroup: HttpRouterGroup;
        startMiddlewareHandlers: TStartMiddlewareHandlers;
        endMiddlewareHandlers: TEndMiddlewareHandlers;
    }>) {
        let upgradeResult: Response | undefined = undefined;

        try {
            await this.#pipesEnforcer({
                type: "START_MIDDLEWARES",
                handlers: startMiddlewareHandlers,
                context: context
            });

            const routeResult = httpRouterGroup.find({
                pathname: url.pathname,
                method: method
            });

            if (!routeResult) {
                upgradeResult = this.finalizeResponse(
                    new Response(undefined, {
                        ...Objects.clientErrorStatuses.NOT_FOUND,
                        headers: responseHeaders
                    })
                );
            } else {
                context.set(routeModelArgsKey, routeResult.model);
                context.set(paramsArgsKey, routeResult.parameters);

                const authResult = await this.#pipesEnforcer({
                    type: "GUARDS",
                    handlers: routeResult.guardHandlers,
                    context: context
                });

                if (authResult !== true) {
                    upgradeResult = this.finalizeResponse(
                        new Response(undefined, {
                            ...(!authResult || authResult === "UNAUTHORIZATION"
                                ? Objects.clientErrorStatuses.UNAUTHORIZED
                                : Objects.clientErrorStatuses.FORBIDDEN),
                            headers: responseHeaders
                        })
                    );
                } else {
                    let upgradeExecution: boolean;

                    try {
                        await this.#pipesEnforcer({
                            type: "OPEN_INTERCEPTORS",
                            handlers: routeResult.openInterceptorHandlers,
                            context: context
                        });

                        upgradeExecution = server.upgrade(request, {
                            headers: responseHeaders,
                            data: {
                                method: request.method.toUpperCase(),
                                pathname: `/${WebSocketRouter.thinAlias(url.pathname)}`,
                                data: await this.#pipesEnforcer({
                                    type: "WEBSOCKET",
                                    context: context
                                })
                            }
                        });
                    } catch (error) {
                        await this.#cleanUp({
                            type: "CLOSE_INTERCEPTORS",
                            handlers: routeResult.closeInterceptorHandlers,
                            context: context
                        });

                        throw error;
                    }

                    await this.#pipesEnforcer({
                        type: "CLOSE_INTERCEPTORS",
                        handlers: routeResult.closeInterceptorHandlers,
                        context: context
                    });

                    if (typeof upgradeExecution !== "boolean" || !upgradeExecution) {
                        upgradeResult = this.finalizeResponse(
                            new Response(undefined, {
                                ...Objects.serverErrorStatuses.INTERNAL_SERVER_ERROR,
                                headers: responseHeaders
                            })
                        );
                    } else {
                        upgradeResult = undefined;
                    }
                }
            }
        } catch (error) {
            await this.#cleanUp({
                type: "END_MIDDLEWARES",
                handlers: endMiddlewareHandlers,
                context: context
            });

            throw error;
        }

        await this.#pipesEnforcer({
            type: "END_MIDDLEWARES",
            handlers: endMiddlewareHandlers,
            context: context
        });

        return upgradeResult;
    }

    /**
     * Serves a file of the static folder
     * @param options values of the request
     * @param options.url parsed URL of the request, its path is the path of the file
     * @param options.path static folder
     * @param options.headers extra headers of the response
     * @param options.cacheTimeInSeconds max age of the `Cache-Control` header, used when the header is not set
     * @param options.responseHeaders headers of the response, changed only when the file exists
     * @returns response with the file, or undefined when the file does not exist
     */
    async #staticFetcher({
        url,
        path,
        headers,
        cacheTimeInSeconds,
        responseHeaders
    }: {
        url: URL;
        path: string;
        responseHeaders: Headers;
        headers?: TParamsType;
        cacheTimeInSeconds?: number;
    }) {
        const file = Bun.file(`${path}/${url.pathname}`);

        if (!(await file.exists())) {
            return;
        }

        if (headers) {
            for (const [key, value] of Object.entries(headers)) {
                responseHeaders.set(key, value);
            }
        }

        if (typeof cacheTimeInSeconds === "number" && !responseHeaders.has("Cache-Control")) {
            responseHeaders.set("Cache-Control", `public, max-age=${cacheTimeInSeconds}`);
        }

        responseHeaders.set("Content-Type", file.type);

        return this.finalizeResponse(
            new Response(file, {
                ...Objects.successfulStatuses.OK,
                headers: responseHeaders
            })
        );
    }

    /**
     * Handles a request with the controllers.
     * Runs start middlewares, guards, open interceptors, the controller, close interceptors, then end middlewares.
     * A missing route gives 404, a rejected guard gives 401 or 403, and both still run the end middlewares.
     * When a step fails, close interceptors (if they were opened) and end middlewares still run.
     * @param options values of the request
     * @param options.context context of the request, which also holds the result of the handlers
     * @param options.url parsed URL of the request
     * @param options.method method of the request
     * @param options.httpRouterGroup group which holds the routes of controllers
     * @param options.startMiddlewareHandlers middlewares to run first
     * @param options.endMiddlewareHandlers middlewares to run last
     * @returns response built from the status, headers and body in the context
     */
    async #httpFetcher({
        context,
        url,
        method,
        httpRouterGroup,
        startMiddlewareHandlers = [],
        endMiddlewareHandlers = []
    }: {
        context: Context;
        url: URL;
        method: THttpMethods;
        httpRouterGroup: HttpRouterGroup;
        startMiddlewareHandlers?: TStartMiddlewareHandlers;
        endMiddlewareHandlers?: TEndMiddlewareHandlers;
    }) {
        const contextOptions = { isStatic: true };

        context.setOptions(contextOptions);

        try {
            await this.#pipesEnforcer({
                type: "START_MIDDLEWARES",
                handlers: startMiddlewareHandlers,
                context: context
            });

            const routeResult = httpRouterGroup.find({
                pathname: url.pathname,
                method: method
            });

            if (!routeResult) {
                context
                    .setOptions({ isStatic: false })
                    .set(responseStatusArgsKey, Objects.clientErrorStatuses.NOT_FOUND.status)
                    .set(responseStatusTextArgsKey, Objects.clientErrorStatuses.NOT_FOUND.statusText)
                    .set(responseBodyArgsKey, undefined);
            } else {
                context.set(routeModelArgsKey, routeResult.model);
                context.set(paramsArgsKey, routeResult.parameters);

                const authResult = await this.#pipesEnforcer({
                    type: "GUARDS",
                    handlers: routeResult.guardHandlers,
                    context: context
                });

                if (authResult !== true) {
                    context
                        .setOptions({ isStatic: false })
                        .set(
                            responseStatusArgsKey,
                            !authResult || authResult === "UNAUTHORIZATION"
                                ? Objects.clientErrorStatuses.UNAUTHORIZED.status
                                : Objects.clientErrorStatuses.FORBIDDEN.status
                        )
                        .set(
                            responseStatusTextArgsKey,
                            !authResult || authResult === "UNAUTHORIZATION"
                                ? Objects.clientErrorStatuses.UNAUTHORIZED.statusText
                                : Objects.clientErrorStatuses.FORBIDDEN.statusText
                        )
                        .set(responseBodyArgsKey, undefined);
                } else {
                    try {
                        await this.#pipesEnforcer({
                            type: "OPEN_INTERCEPTORS",
                            handlers: routeResult.openInterceptorHandlers,
                            context: context
                        });

                        await this.#pipesEnforcer({
                            type: "CONTROLLER",
                            context: context
                        });
                    } catch (error) {
                        await this.#cleanUp({
                            type: "CLOSE_INTERCEPTORS",
                            handlers: routeResult.closeInterceptorHandlers,
                            context: context
                        });

                        throw error;
                    }

                    await this.#pipesEnforcer({
                        type: "CLOSE_INTERCEPTORS",
                        handlers: routeResult.closeInterceptorHandlers,
                        context: context
                    });
                }
            }
        } catch (error) {
            await this.#cleanUp({
                type: "END_MIDDLEWARES",
                handlers: endMiddlewareHandlers,
                context: context
            });

            throw error;
        }

        await this.#pipesEnforcer({
            type: "END_MIDDLEWARES",
            handlers: endMiddlewareHandlers,
            context: context
        });

        const latestResponseHeaders =
                context.get<Headers | null | undefined>(responseHeadersArgsKey, {
                    isStatic: true
                }) || new Headers(),
            latestResponseBody = context.get<unknown>(responseBodyArgsKey, { isStatic: false }),
            latestResponseStatus = context.get<unknown>(responseStatusArgsKey, {
                isStatic: false
            }),
            latestResponseStatusText = context.get<unknown>(responseStatusTextArgsKey, {
                isStatic: false
            });

        return this.serializeResponse({
            status:
                typeof latestResponseStatus !== "number"
                    ? method === "POST"
                        ? 201
                        : undefined
                    : latestResponseStatus,
            statusText:
                typeof latestResponseStatusText !== "string" ? undefined : latestResponseStatusText,
            headers: latestResponseHeaders,
            data: latestResponseBody
        });
    }

    /**
     * Resolves a container: loads its config, loaders, dependencies, middlewares, guards and interceptors,
     * then resolves its modules, which inherit all of them.
     * Throws when the class is not a container or when one of its parts can not be created.
     * @param options values of the container
     * @param options.containerClass class decorated with `@Container()`
     * @param options.prefix prefix of every route
     * @param options.options options of the application
     * @param options.extendInjector injector to copy the existing instances from
     * @param options.startMiddlewareHandlers list which receives the start middlewares
     * @param options.endMiddlewareHandlers list which receives the end middlewares
     * @param options.guardHandlers guards inherited from the parent, the new guards are added to this list
     * @param options.openInterceptorHandlers open interceptors inherited from the parent, the new ones are added to this list
     * @param options.closeInterceptorHandlers close interceptors inherited from the parent, the new ones are added to this list
     * @param options.controllerRouterGroup group which receives the routers of controllers
     * @param options.webSocketHttpRouterGroup group which receives the upgrade routes of webSockets
     * @param options.webSocketRouterGroup group which receives the event routes of webSockets
     * @returns middlewares and router groups, including those of the modules
     */
    async #containerResolver({
        prefix = "",
        startMiddlewareHandlers = [],
        endMiddlewareHandlers = [],
        guardHandlers = [],
        openInterceptorHandlers = [],
        closeInterceptorHandlers = [],
        controllerRouterGroup = new HttpRouterGroup(),
        webSocketHttpRouterGroup = new HttpRouterGroup(),
        webSocketRouterGroup = new WebSocketRouterGroup(),
        containerClass,
        options,
        extendInjector
    }: {
        containerClass: TConstructor;
        prefix?: string;
        options: Omit<TApplicationOptions, "prefix">;
        extendInjector?: Injector;
        startMiddlewareHandlers?: TStartMiddlewareHandlers;
        endMiddlewareHandlers?: TEndMiddlewareHandlers;
        guardHandlers?: TGuardHandlers;
        openInterceptorHandlers?: TOpenInterceptorHandlers;
        closeInterceptorHandlers?: TCloseInterceptorHandlers;
        controllerRouterGroup?: HttpRouterGroup;
        webSocketHttpRouterGroup?: HttpRouterGroup;
        webSocketRouterGroup?: WebSocketRouterGroup;
    }) {
        if (!Reflect.getOwnMetadataKeys(containerClass).includes(containerKey)) {
            throw Error(`[${containerClass.name}] is not a container.`);
        }

        const injector = !extendInjector ? new Injector() : new Injector(extendInjector);
        const containerMetadata: TContainerMetadata = Reflect.getOwnMetadata(
            containerKey,
            containerClass
        );

        const {
            loaders,
            middlewares,
            dependencies,
            modules,
            guards,
            interceptors,
            prefix: containerPrefix,
            config: containerConfig
        } = containerMetadata || {};

        const { config } = Object.freeze({
            config: {
                ...(typeof options.config !== "function" ? options.config : await options.config()),
                ...(typeof containerConfig !== "function"
                    ? typeof containerConfig !== "object"
                        ? undefined
                        : "key" in containerConfig &&
                            "value" in containerConfig &&
                            typeof containerConfig.key === "symbol"
                          ? typeof containerConfig.value !== "function"
                              ? containerConfig.value
                              : await containerConfig.value()
                          : containerConfig
                    : await containerConfig())
            }
        });

        injector.set(
            containerConfig &&
                "key" in containerConfig &&
                "value" in containerConfig &&
                typeof containerConfig.key === "symbol"
                ? containerConfig.key
                : configKey,
            config
        );

        if (loaders) {
            const loaderFunctions = [];

            for (const [key, func] of Object.entries(loaders)) {
                loaderFunctions.push(async () => {
                    try {
                        const result = await func({ config });

                        console.info(
                            `${ansiText(" INFO ", {
                                color: "white",
                                backgroundColor: "blue",
                                bold: true
                            })} Loader [${key}] initialized successfully.`
                        );

                        return result;
                    } catch (error) {
                        console.error(
                            `${ansiText(" WARN ", {
                                color: "yellow",
                                backgroundColor: "red",
                                bold: true
                            })} Loader [${key}] initialization failed.`
                        );
                        options.debug && console.error(error);
                        throw error;
                    }
                });
            }

            const results = await Promise.all(loaderFunctions.map((func) => func()));

            for (const [key, value] of results) {
                injector.set(key, value);
            }
        }

        if (dependencies) {
            for (const dependency of dependencies) {
                const registerResult = injector.get(dependency);

                if (!registerResult) {
                    throw new Error(`Can not collect dependency [${dependency.name}].`);
                }
            }
        }

        if (middlewares) {
            const middlwareChecker = (instance: unknown, _: unknown): _ is IMiddleware =>
                !!instance;

            for (const middleware of middlewares) {
                const instance = injector.get<IMiddleware>(middleware);

                if (!instance || !middlwareChecker(instance, middleware)) {
                    throw new Error(`Can not collect middleware [${middleware.name}].`);
                }

                if (instance.start && typeof instance.start === "function") {
                    const argumentsMetadata: TArgumentsMetadataCollection =
                        Reflect.getOwnMetadata(argumentsKey, middleware, "start") || {};

                    startMiddlewareHandlers.push(
                        Object.freeze({
                            class: middleware,
                            funcName: "start",
                            func: instance.start.bind(instance),
                            argumentsMetadata: argumentsMetadata
                        })
                    );
                }

                if (instance.end && typeof instance.end === "function") {
                    const argumentsMetadata: TArgumentsMetadataCollection =
                        Reflect.getOwnMetadata(argumentsKey, middleware, "end") || {};

                    endMiddlewareHandlers.push(
                        Object.freeze({
                            class: middleware,
                            funcName: "end",
                            func: instance.end.bind(instance),
                            argumentsMetadata: argumentsMetadata
                        })
                    );
                }
            }
        }

        if (guards) {
            const guardChecker = (instance: unknown, _: unknown): _ is IGuard => !!instance;

            for (const guard of guards) {
                const instance = injector.get<IGuard>(guard);

                if (!instance || !guardChecker(instance, guard)) {
                    throw new Error(`Can not collect guard [${guard.name}].`);
                }

                const argumentsMetadata: TArgumentsMetadataCollection =
                    Reflect.getOwnMetadata(argumentsKey, guard, "enforce") || {};

                guardHandlers.push(
                    Object.freeze({
                        class: guard,
                        funcName: "enforce",
                        func: instance.enforce.bind(instance),
                        argumentsMetadata: argumentsMetadata
                    })
                );
            }
        }

        if (interceptors) {
            const interceptorChecker = (instance: unknown, _: unknown): _ is IInterceptor =>
                !!instance;

            for (const interceptor of interceptors) {
                const instance = injector.get<IInterceptor>(interceptor);

                if (!instance || !interceptorChecker(instance, interceptor)) {
                    throw new Error(`Can not collect interceptor [${interceptor.name}].`);
                }

                if (instance) {
                    if (instance.open && typeof instance.open === "function") {
                        const argumentsMetadata: TArgumentsMetadataCollection =
                            Reflect.getOwnMetadata(argumentsKey, interceptor, "open") || {};

                        openInterceptorHandlers.push(
                            Object.freeze({
                                class: interceptor,
                                funcName: "open",
                                func: instance.open.bind(instance),
                                argumentsMetadata: argumentsMetadata
                            })
                        );
                    }

                    if (instance.close && typeof instance.close === "function") {
                        const argumentsMetadata: TArgumentsMetadataCollection =
                            Reflect.getOwnMetadata(argumentsKey, interceptor, "close") || {};

                        closeInterceptorHandlers.push(
                            Object.freeze({
                                class: interceptor,
                                funcName: "close",
                                func: instance.close.bind(instance),
                                argumentsMetadata: argumentsMetadata
                            })
                        );
                    }
                }
            }
        }

        if (modules) {
            const fullPrefix = [prefix.trim(), containerPrefix?.trim() || ""]
                .filter((prefix) => prefix.length > 0)
                .join("/");

            for (const module of modules) {
                try {
                    await this.#moduleResolver({
                        prefix: fullPrefix,
                        moduleClass: module,
                        extendInjector: injector,
                        options: options,
                        startMiddlewareHandlers: startMiddlewareHandlers,
                        endMiddlewareHandlers: endMiddlewareHandlers,
                        guardHandlers: [...guardHandlers],
                        openInterceptorHandlers: [...openInterceptorHandlers],
                        closeInterceptorHandlers: [...closeInterceptorHandlers],
                        controllerRouterGroup: controllerRouterGroup,
                        webSocketHttpRouterGroup: webSocketHttpRouterGroup,
                        webSocketRouterGroup: webSocketRouterGroup
                    });
                } catch (error: unknown) {
                    console.group(`Can not resolve module: [${module.name}].`);
                    console.error(error);
                    console.groupEnd();
                    throw error;
                }
            }
        }

        return Object.freeze({
            startMiddlewareHandlers: startMiddlewareHandlers,
            endMiddlewareHandlers: endMiddlewareHandlers,
            controllerRouterGroup: controllerRouterGroup,
            webSocketHttpRouterGroup: webSocketHttpRouterGroup,
            webSocketRouterGroup: webSocketRouterGroup
        });
    }

    /**
     * Resolves a module: loads its config, loaders, dependencies, middlewares, guards and interceptors,
     * then registers its controllers and webSockets.
     * The config is registered only when the module declares one.
     * Throws when the class is not a module or when one of its parts can not be created.
     * @param options values of the module
     * @param options.moduleClass class decorated with `@Module()`
     * @param options.prefix prefix inherited from the parent
     * @param options.options options of the application
     * @param options.extendInjector injector to copy the existing instances from
     * @param options.startMiddlewareHandlers list which receives the start middlewares
     * @param options.endMiddlewareHandlers list which receives the end middlewares
     * @param options.guardHandlers guards inherited from the parent, the new guards are added to this list
     * @param options.openInterceptorHandlers open interceptors inherited from the parent, the new ones are added to this list
     * @param options.closeInterceptorHandlers close interceptors inherited from the parent, the new ones are added to this list
     * @param options.controllerRouterGroup group which receives the routers of controllers
     * @param options.webSocketHttpRouterGroup group which receives the upgrade routes of webSockets
     * @param options.webSocketRouterGroup group which receives the event routes of webSockets
     * @returns middlewares and router groups, including those of this module
     */
    async #moduleResolver({
        prefix = "",
        startMiddlewareHandlers = [],
        endMiddlewareHandlers = [],
        guardHandlers = [],
        openInterceptorHandlers = [],
        closeInterceptorHandlers = [],
        controllerRouterGroup = new HttpRouterGroup(),
        webSocketHttpRouterGroup = new HttpRouterGroup(),
        webSocketRouterGroup = new WebSocketRouterGroup(),
        moduleClass,
        options,
        extendInjector
    }: {
        prefix?: string;
        moduleClass: TConstructor;
        options: Omit<TApplicationOptions, "prefix">;
        extendInjector?: Injector;
        startMiddlewareHandlers?: TStartMiddlewareHandlers;
        endMiddlewareHandlers?: TEndMiddlewareHandlers;
        guardHandlers?: TGuardHandlers;
        openInterceptorHandlers?: TOpenInterceptorHandlers;
        closeInterceptorHandlers?: TCloseInterceptorHandlers;
        controllerRouterGroup?: HttpRouterGroup;
        webSocketHttpRouterGroup?: HttpRouterGroup;
        webSocketRouterGroup?: WebSocketRouterGroup;
    }) {
        if (!Reflect.getOwnMetadataKeys(moduleClass).includes(moduleKey)) {
            throw Error(`[${moduleClass.name}] is not a module.`);
        }

        const injector = !extendInjector ? new Injector() : new Injector(extendInjector);
        const moduleMetadata: TModuleMetadata = Reflect.getOwnMetadata(moduleKey, moduleClass);

        const {
            loaders,
            middlewares,
            guards,
            interceptors,
            controllers,
            dependencies,
            webSockets,
            prefix: modulePrefix,
            config: moduleConfig
        } = moduleMetadata || {};

        const fullPrefix = [prefix.trim(), modulePrefix?.trim() || ""]
            .filter((prefix) => prefix.length > 0)
            .join("/");

        const { config } = Object.freeze({
            config: !moduleConfig
                ? undefined
                : {
                      ...(typeof options.config !== "function"
                          ? options.config
                          : await options.config()),
                      ...(typeof moduleConfig !== "function"
                          ? typeof moduleConfig !== "object"
                              ? undefined
                              : "key" in moduleConfig &&
                                  "value" in moduleConfig &&
                                  typeof moduleConfig.key === "symbol"
                                ? typeof moduleConfig.value !== "function"
                                    ? moduleConfig.value
                                    : await moduleConfig.value()
                                : moduleConfig
                          : await moduleConfig())
                  }
        });

        config &&
            injector.set(
                moduleConfig &&
                    "key" in moduleConfig &&
                    "value" in moduleConfig &&
                    typeof moduleConfig.key === "symbol"
                    ? moduleConfig.key
                    : configKey,
                config
            );

        if (loaders) {
            const loaderFunctions = [];

            for (const [key, func] of Object.entries(loaders)) {
                loaderFunctions.push(async () => {
                    try {
                        const result = await func({ config });

                        console.info(
                            `${ansiText(" INFO ", {
                                color: "white",
                                backgroundColor: "blue",
                                bold: true
                            })} Loader [${key}] initialized successfully.`
                        );

                        return result;
                    } catch (error) {
                        console.error(
                            `${ansiText(" WARN ", {
                                color: "yellow",
                                backgroundColor: "red",
                                bold: true
                            })} Loader [${key}] initialization failed.`
                        );
                        options.debug && console.error(error);
                        throw error;
                    }
                });
            }

            const results = await Promise.all(loaderFunctions.map((func) => func()));

            for (let i = 0; i < results.length; i++) {
                const [key, value] = results[i];
                injector.set(key, value);
            }
        }

        if (dependencies) {
            for (const dependency of dependencies) {
                const registerResult = injector.get(dependency);

                if (!registerResult) {
                    throw new Error(`Can not collect dependency [${dependency.name}].`);
                }
            }
        }

        if (middlewares) {
            const middlwareChecker = (instance: unknown, _: unknown): _ is IMiddleware =>
                !!instance;

            for (const middleware of middlewares) {
                const instance = injector.get<IMiddleware>(middleware);

                if (!instance || !middlwareChecker(instance, middleware)) {
                    throw new Error(`Can not collect middleware [${middleware.name}].`);
                }

                if (instance.start && typeof instance.start === "function") {
                    const argumentsMetadata: TArgumentsMetadataCollection =
                        Reflect.getOwnMetadata(argumentsKey, middleware, "start") || {};

                    startMiddlewareHandlers.push(
                        Object.freeze({
                            class: middleware,
                            funcName: "start",
                            func: instance.start.bind(instance),
                            argumentsMetadata: argumentsMetadata
                        })
                    );
                }

                if (instance.end && typeof instance.end === "function") {
                    const argumentsMetadata: TArgumentsMetadataCollection =
                        Reflect.getOwnMetadata(argumentsKey, middleware, "end") || {};

                    endMiddlewareHandlers.push(
                        Object.freeze({
                            class: middleware,
                            funcName: "end",
                            func: instance.end.bind(instance),
                            argumentsMetadata: argumentsMetadata
                        })
                    );
                }
            }
        }

        if (guards) {
            const guardChecker = (instance: unknown, _: unknown): _ is IGuard => !!instance;

            for (const guard of guards) {
                const instance = injector.get<IGuard>(guard);

                if (!instance || !guardChecker(instance, guard)) {
                    throw new Error(`Can not collect guard [${guard.name}].`);
                }

                const argumentsMetadata: TArgumentsMetadataCollection =
                    Reflect.getOwnMetadata(argumentsKey, guard, "enforce") || {};

                guardHandlers.push(
                    Object.freeze({
                        class: guard,
                        funcName: "enforce",
                        func: instance.enforce.bind(instance),
                        argumentsMetadata: argumentsMetadata
                    })
                );
            }
        }

        if (interceptors) {
            const interceptorChecker = (instance: unknown, _: unknown): _ is IInterceptor =>
                !!instance;

            for (const interceptor of interceptors) {
                const instance = injector.get<IInterceptor>(interceptor);

                if (!instance || !interceptorChecker(instance, interceptor)) {
                    throw new Error(`Can not collect interceptor [${interceptor.name}].`);
                }

                if (instance) {
                    if (instance.open && typeof instance.open === "function") {
                        const argumentsMetadata: TArgumentsMetadataCollection =
                            Reflect.getOwnMetadata(argumentsKey, interceptor, "open") || {};

                        openInterceptorHandlers.push(
                            Object.freeze({
                                class: interceptor,
                                funcName: "open",
                                func: instance.open.bind(instance),
                                argumentsMetadata: argumentsMetadata
                            })
                        );
                    }

                    if (instance.close && typeof instance.close === "function") {
                        const argumentsMetadata: TArgumentsMetadataCollection =
                            Reflect.getOwnMetadata(argumentsKey, interceptor, "close") || {};

                        closeInterceptorHandlers.push(
                            Object.freeze({
                                class: interceptor,
                                funcName: "close",
                                func: instance.close.bind(instance),
                                argumentsMetadata: argumentsMetadata
                            })
                        );
                    }
                }
            }
        }

        if (controllers) {
            for (const controller of controllers) {
                this.#controllerResolver({
                    controllerConstructor: controller,
                    prefix: fullPrefix,
                    injector: injector,
                    httpRouterGroup: controllerRouterGroup,
                    guardHandlers: [...guardHandlers],
                    openInterceptorHandlers: [...openInterceptorHandlers],
                    closeInterceptorHandlers: [...closeInterceptorHandlers]
                });
            }
        }

        if (webSockets) {
            for (const webSocket of webSockets) {
                this.#webSocketResolver({
                    webSocketConstructor: webSocket,
                    injector: injector,
                    prefix: fullPrefix,
                    webSocketHttpRouterGroup: webSocketHttpRouterGroup,
                    webSocketRouterGroup: webSocketRouterGroup,
                    guardHandlers: [...guardHandlers],
                    openInterceptorHandlers: [...openInterceptorHandlers],
                    closeInterceptorHandlers: [...closeInterceptorHandlers]
                });
            }
        }

        return Object.freeze({
            startMiddlewareHandlers: startMiddlewareHandlers,
            endMiddlewareHandlers: endMiddlewareHandlers,
            controllerRouterGroup: controllerRouterGroup,
            webSocketHttpRouterGroup: webSocketHttpRouterGroup,
            webSocketRouterGroup: webSocketRouterGroup
        });
    }

    /**
     * Creates a controller and registers its routes.
     * Throws when the class is not a controller or can not be created.
     * @param options values of the controller
     * @param options.controllerConstructor class decorated with `@Controller()`
     * @param options.prefix prefix of the module
     * @param options.injector injector which creates the controller
     * @param options.httpRouterGroup group which receives the router
     * @param options.guardHandlers guards to run before each handler
     * @param options.openInterceptorHandlers interceptors to run before each handler
     * @param options.closeInterceptorHandlers interceptors to run after each handler
     * @returns the group which received the router
     */
    #controllerResolver({
        controllerConstructor,
        prefix = "",
        injector = new Injector(),
        httpRouterGroup = new HttpRouterGroup(),
        guardHandlers = [],
        openInterceptorHandlers = [],
        closeInterceptorHandlers = []
    }: Readonly<{
        controllerConstructor: TConstructor;
        injector?: Injector;
        prefix?: string;
        httpRouterGroup?: HttpRouterGroup;
        guardHandlers?: TGuardHandlers;
        openInterceptorHandlers?: TOpenInterceptorHandlers;
        closeInterceptorHandlers?: TCloseInterceptorHandlers;
    }>) {
        if (!Reflect.getOwnMetadataKeys(controllerConstructor).includes(controllerKey)) {
            throw Error(`[${controllerConstructor.name}] is not a controller.`);
        }

        const controller = injector.get<IController>(controllerConstructor);

        if (!controller) {
            throw Error("Can not initialize controller.");
        }

        const controllerMetadata: TControllerMetadata = Reflect.getOwnMetadata(
            controllerKey,
            controllerConstructor
        ) || {
            prefix: "/",
            httpMetadata: []
        };

        const fullPrefix = [prefix.trim(), controllerMetadata.prefix.trim()]
            .filter((prefix) => prefix.length > 0)
            .join("/");

        const router = new HttpRouter({
            alias: fullPrefix,
            guardHandlers: guardHandlers,
            openInterceptorHandlers: openInterceptorHandlers,
            closeInterceptorHandlers: closeInterceptorHandlers
        });

        for (const routeMetadata of controllerMetadata.httpMetadata) {
            if (typeof routeMetadata.descriptor.value !== "function") {
                continue;
            }

            const route = router.route({
                alias: routeMetadata.path
            });
            const handler = routeMetadata.descriptor.value.bind(controller);
            const httpRouteModel = Object.freeze({
                class: controllerConstructor,
                funcName: routeMetadata.methodName,
                func: handler,
                argumentsMetadata: routeMetadata.argumentsMetadata
            });

            switch (routeMetadata.httpMethod) {
                case "GET":
                    route.get({ model: httpRouteModel });
                    break;
                case "POST":
                    route.post({ model: httpRouteModel });
                    break;
                case "PUT":
                    route.put({ model: httpRouteModel });
                    break;
                case "PATCH":
                    route.patch({ model: httpRouteModel });
                    break;
                case "DELETE":
                    route.delete({ model: httpRouteModel });
                    break;
                case "OPTIONS":
                    route.options({ model: httpRouteModel });
                    break;
            }
        }

        return httpRouterGroup.add(router);
    }

    /**
     * Reads and parses the body of a request.
     * Throws a 400 error when the body can not be parsed.
     * A body which was already read is a mistake of the application, so its error is kept.
     * @param request request to read
     * @param parser format of the body
     * @returns parsed body, or undefined when there is no request
     */
    async #readBody(
        request: Request | undefined,
        parser: "arrayBuffer" | "blob" | "formData" | "json" | "text"
    ): Promise<unknown> {
        const isUsed = request?.bodyUsed;

        try {
            return await request?.[parser]();
        } catch (error) {
            if (isUsed) {
                throw error;
            }

            throw new HttpClientError({
                httpCode: 400,
                message: `Can not parse the request body as [${parser}].`
            });
        }
    }

    /**
     * Validates the value of one argument with the custom validator.
     * The value is returned as it is when there is no validator or no schema.
     * A function is called to create the schema, a class is given to the validator as it is.
     * Throws a 400 error when the value is invalid, and a 500 error when the validation itself fails.
     * Details of a 500 error go to the console, and to the client only in debug mode.
     * @template TValidationSchema type of the schema
     * @param options values of the argument
     * @param options.context context given to a schema which is a function
     * @param options.data value to validate
     * @param options.validationSchema schema, or function which creates the schema
     * @param options.argumentIndex position of the argument
     * @param options.funcName name of the function which receives the argument
     * @returns value returned by the validator, or the original value when nothing is validated
     */
    async #argumentsResolver<TValidationSchema = unknown>({
        context,
        data,
        validationSchema,
        argumentIndex,
        funcName
    }: {
        context: IContext;
        data: unknown;
        validationSchema:
            | TValidationSchema
            | ((context: IContext) => TValidationSchema | Promise<TValidationSchema>);
        argumentIndex: number;
        funcName: string | symbol;
    }) {
        if (!this.#customValidator || !validationSchema) {
            return data;
        }

        try {
            const inferValidationSchema =
                typeof validationSchema === "function" && hasCallSignature(validationSchema)
                    ? await validationSchema(context)
                    : validationSchema;

            const validation = await this.#customValidator.validate(
                data,
                inferValidationSchema,
                argumentIndex,
                funcName
            );

            if (!(validation instanceof ValidationFailed)) {
                return validation;
            }

            throw new HttpClientError({
                httpCode: 400,
                message: `Validation at the [${funcName.toString()}] method fails at positional argument [${argumentIndex}].`,
                data: validation.error
            });
        } catch (error) {
            if (error instanceof HttpClientError) {
                throw error;
            }

            console.error(error);

            throw new HttpServerError({
                httpCode: 500,
                message: `Validation at the [${funcName.toString()}] method error at positional argument [${argumentIndex}].`,
                data: !this.options.debug
                    ? undefined
                    : !(error instanceof Error)
                      ? error
                      : [
                            {
                                message: error.message,
                                code: error.name,
                                cause: error.cause
                            }
                        ]
            });
        }
    }

    /**
     * Creates a webSocket and registers its upgrade routes and event handlers.
     * Throws when the class is not a webSocket, can not be created or has a dynamic path.
     * @param options values of the webSocket
     * @param options.webSocketConstructor class decorated with `@WebSocket()`
     * @param options.webSocketHttpRouterGroup group which receives the upgrade routes
     * @param options.webSocketRouterGroup group which receives the event routes
     * @param options.injector injector which creates the webSocket
     * @param options.prefix prefix of the module
     * @param options.guardHandlers guards to run before each handler
     * @param options.openInterceptorHandlers interceptors to run before each handler
     * @param options.closeInterceptorHandlers interceptors to run after each handler
     * @returns both groups which received the routes
     */
    #webSocketResolver({
        webSocketConstructor,
        prefix = "",
        injector = new Injector(),
        webSocketHttpRouterGroup = new HttpRouterGroup(),
        webSocketRouterGroup = new WebSocketRouterGroup(),
        guardHandlers = [],
        openInterceptorHandlers = [],
        closeInterceptorHandlers = []
    }: Readonly<{
        webSocketConstructor: TConstructor;
        webSocketHttpRouterGroup?: HttpRouterGroup;
        webSocketRouterGroup?: WebSocketRouterGroup;
        injector?: Injector;
        prefix?: string;
        guardHandlers?: TGuardHandlers;
        openInterceptorHandlers?: TOpenInterceptorHandlers;
        closeInterceptorHandlers?: TCloseInterceptorHandlers;
    }>): Readonly<{
        webSocketHttpRouterGroup: HttpRouterGroup;
        webSocketRouterGroup: WebSocketRouterGroup;
    }> {
        if (!Reflect.getOwnMetadataKeys(webSocketConstructor).includes(webSocketKey)) {
            throw Error(`[${webSocketConstructor.name}] is not a websocket route.`);
        }

        const webSocket = injector.get<IWebSocket | undefined>(webSocketConstructor);

        if (!webSocket) {
            throw Error("Can not initialize webSocket.");
        }

        const webSocketMetadata: TWebSocketMetadata = Reflect.getOwnMetadata(
            webSocketKey,
            webSocketConstructor
        ) || {
            prefix: "/",
            events: [],
            httpMetadata: []
        };

        const fullPrefix = `/${prefix}/${webSocketMetadata.prefix}`;

        if (/[:*(){}?+\\]/.test(fullPrefix)) {
            throw Error(
                `[${webSocketConstructor.name}] can not use dynamic path [${WebSocketRouter.thinAlias(fullPrefix)}], webSocket only supports static path.`
            );
        }

        const router = new HttpRouter({
            alias: fullPrefix,
            guardHandlers: guardHandlers,
            openInterceptorHandlers: openInterceptorHandlers,
            closeInterceptorHandlers: closeInterceptorHandlers
        });

        for (const httpMetadata of webSocketMetadata.httpMetadata) {
            const route = router.route({
                alias: httpMetadata.path
            });
            const handler = !httpMetadata.descriptor
                ? () => undefined
                : httpMetadata.descriptor.value.bind(webSocket);

            const httpRouteModel = Object.freeze({
                class: webSocketConstructor,
                funcName: httpMetadata.methodName,
                func: handler,
                argumentsMetadata: httpMetadata.argumentsMetadata
            });

            switch (httpMetadata.httpMethod) {
                case "GET":
                    route.get({ model: httpRouteModel });
                    break;
                case "POST":
                    route.post({ model: httpRouteModel });
                    break;
            }
        }

        webSocketHttpRouterGroup.add(router);

        const webSocketRouter = new WebSocketRouter(fullPrefix);

        for (const [key, event] of Object.entries(webSocketMetadata.events)) {
            const webSocketRoute = new WebSocketRoute({
                eventName: key,
                metadata: event
            });

            webSocketRouter.addRoutes(webSocketRoute);
        }

        webSocketRouter.bind(webSocket);
        webSocketRouterGroup.addRouters(webSocketRouter);

        return Object.freeze({
            webSocketHttpRouterGroup: webSocketHttpRouterGroup,
            webSocketRouterGroup: webSocketRouterGroup
        });
    }

    /**
     * Runs the closing step of a request which failed, so handlers can release what they opened.
     * Every handler runs, an error of one handler goes to the console and does not stop the others.
     * @param data values of the step
     * @param data.type closing step to run
     * @param data.handlers handlers of the step
     * @param data.context context of the request
     * @returns promise which resolves when every handler has run
     */
    async #cleanUp({
        type,
        handlers,
        context
    }: (TEndMiddlewaresPipe | TCloseInterceptorsPipe) & { context: Context }) {
        const { endMiddlewares, closeInterceptors } = this.#resolutedOptions.pipelineStrategy;
        const strategy = type === "END_MIDDLEWARES" ? endMiddlewares : closeInterceptors;

        for (const handler of strategy === "FIFO" ? handlers : handlers.toReversed()) {
            try {
                await this.#pipesEnforcer({
                    type: type,
                    handlers: [handler],
                    context: context
                } as TEndMiddlewaresPipe & { context: Context });
            } catch (error) {
                console.error(error);
            }
        }
    }

    /**
     * Runs one step of a request: resolves the arguments of each handler from the context, then calls it.
     * Middlewares and interceptors follow the pipeline strategy, guards stop at the first result which is not true.
     * The result of a controller is stored in the context as the response body.
     * @param data values of the step
     * @param data.type step to run
     * @param data.handlers handlers of the step, not used by the controller and webSocket steps
     * @param data.context context of the request
     * @returns result of the guards, data of the webSocket upgrade, or undefined for the other steps
     */
    async #pipesEnforcer(
        data: TStartMiddlewaresPipe & {
            context: Context;
        }
    ): Promise<undefined>;
    async #pipesEnforcer(
        data: TEndMiddlewaresPipe & {
            context: Context;
        }
    ): Promise<undefined>;
    async #pipesEnforcer(
        data: TOpenInterceptorsPipe & {
            context: Context;
        }
    ): Promise<undefined>;
    async #pipesEnforcer(
        data: TCloseInterceptorsPipe & {
            context: Context;
        }
    ): Promise<undefined>;
    async #pipesEnforcer(
        data: TGuardsPipe & {
            context: Context;
        }
    ): Promise<TGuardReturn>;
    async #pipesEnforcer(
        data: TControllerPipe & {
            context: Context;
        }
    ): Promise<undefined>;
    async #pipesEnforcer(
        data: TWebSocketPipe & {
            context: Context;
        }
    ): Promise<unknown>;
    async #pipesEnforcer({
        type,
        handlers,
        context
    }: TPipesEnforcerUnion & {
        context: Context;
    }): Promise<unknown> {
        const contextOptions = { isStatic: true };

        context.setOptions(contextOptions);

        if (handlers?.length === 0) {
            return type === "GUARDS" ? true : undefined;
        }

        const httpServer =
                context.get<Server<TWebSocketUpgradeData> | null | undefined>(
                    httpServerArgsKey,
                    contextOptions
                ) || undefined,
            request =
                context.get<Request | null | undefined>(requestArgsKey, contextOptions) ||
                undefined,
            requestHeaders =
                context.get<Headers | null | undefined>(requestHeaderArgsKey, contextOptions) ||
                undefined,
            responseHeaders =
                context.get<Headers | null | undefined>(responseHeadersArgsKey, contextOptions) ||
                undefined,
            parameters =
                context.get<TParamsType | null | undefined>(paramsArgsKey, contextOptions) ||
                undefined,
            routeModel =
                context.get<
                    NonNullable<ReturnType<HttpRouterGroup["find"]>>["model"] | null | undefined
                >(routeModelArgsKey, contextOptions) || undefined;

        if (type === "START_MIDDLEWARES" || type === "END_MIDDLEWARES") {
            const strategy =
                type === "START_MIDDLEWARES"
                    ? this.#resolutedOptions.pipelineStrategy.startMiddlewares
                    : this.#resolutedOptions.pipelineStrategy.endMiddlewares;

            for (
                let i = strategy === "FIFO" ? 0 : handlers.length - 1;
                strategy === "FIFO" ? i < handlers.length : i > -1;
                strategy === "FIFO" ? i++ : i--
            ) {
                const args = [];
                const { func: handler, funcName: functionName, argumentsMetadata } = handlers[i];

                for (const argMetadata of Object.values(argumentsMetadata)) {
                    switch (argMetadata.type) {
                        case contextArgsKey:
                            args[argMetadata.index] = !argMetadata.key
                                ? context
                                : context.get(argMetadata.key, contextOptions);
                            break;
                        case requestArgsKey:
                            args[argMetadata.index] = request;
                            break;
                        case requestBodyArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? await this.#readBody(request, argMetadata.parser)
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: await this.#readBody(request, argMetadata.parser),
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case requestHeadersArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? requestHeaders
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: requestHeaders?.toJSON(),
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case requestHeaderArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? requestHeaders?.get(argMetadata.key) || undefined
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: requestHeaders?.get(argMetadata.key) || undefined,
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case paramArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? parameters?.[argMetadata.key] || undefined
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: parameters?.[argMetadata.key] || undefined,
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case routeModelArgsKey:
                            args[argMetadata.index] = undefined;
                            break;
                        case responseHeadersArgsKey:
                            args[argMetadata.index] = responseHeaders;
                            break;
                        case httpServerArgsKey:
                            args[argMetadata.index] = httpServer;
                            break;
                        default:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? context.get(argMetadata.type, contextOptions)
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: context.get(argMetadata.type, contextOptions),
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                    }
                }

                await handler(...args);
            }
        } else if (type === "GUARDS") {
            if (!routeModel || handlers.length === 0) {
                return true;
            }

            for (let i = 0; i < handlers.length; i++) {
                const args = [];
                const { func: handler, funcName: functionName, argumentsMetadata } = handlers[i];

                for (const argMetadata of Object.values(argumentsMetadata)) {
                    switch (argMetadata.type) {
                        case requestArgsKey:
                            args[argMetadata.index] = request;
                            break;
                        case requestBodyArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? await this.#readBody(request, argMetadata.parser)
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: await this.#readBody(request, argMetadata.parser),
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case contextArgsKey:
                            args[argMetadata.index] = !argMetadata.key
                                ? context
                                : context.get(argMetadata.key);
                            break;
                        case requestHeadersArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? requestHeaders
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: requestHeaders?.toJSON(),
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case responseHeadersArgsKey:
                            args[argMetadata.index] = responseHeaders;
                            break;
                        case requestHeaderArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? requestHeaders?.get(argMetadata.key) || undefined
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: requestHeaders?.get(argMetadata.key) || undefined,
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case paramArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? parameters?.[argMetadata.key] || undefined
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: parameters?.[argMetadata.key],
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case routeModelArgsKey:
                            args[argMetadata.index] = routeModel;
                            break;
                        case httpServerArgsKey:
                            args[argMetadata.index] = httpServer;
                            break;
                        default:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? context.get(argMetadata.type)
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: context.get(argMetadata.type),
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                    }
                }

                const guardResult = await handler(...args);

                if (guardResult !== true) {
                    return guardResult;
                }
            }

            return true;
        } else if (type === "OPEN_INTERCEPTORS" || type === "CLOSE_INTERCEPTORS") {
            if (!routeModel) {
                return;
            }

            const strategy =
                type === "OPEN_INTERCEPTORS"
                    ? this.#resolutedOptions.pipelineStrategy.openInterceptors
                    : this.#resolutedOptions.pipelineStrategy.closeInterceptors;

            for (
                let i = strategy === "FIFO" ? 0 : handlers.length - 1;
                strategy === "FIFO" ? i < handlers.length : i > -1;
                strategy === "FIFO" ? i++ : i--
            ) {
                const args = [];
                const { func: handler, funcName: functionName, argumentsMetadata } = handlers[i];

                for (const argMetadata of Object.values(argumentsMetadata)) {
                    switch (argMetadata.type) {
                        case requestArgsKey:
                            args[argMetadata.index] = request;
                            break;
                        case requestBodyArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? await this.#readBody(request, argMetadata.parser)
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: await this.#readBody(request, argMetadata.parser),
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case contextArgsKey:
                            args[argMetadata.index] = !argMetadata.key
                                ? context
                                : context.get(argMetadata.key);
                            break;
                        case requestHeadersArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? requestHeaders
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: requestHeaders?.toJSON(),
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case requestHeaderArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? requestHeaders?.get(argMetadata.key) || undefined
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: requestHeaders?.get(argMetadata.key) || undefined,
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case responseHeadersArgsKey:
                            args[argMetadata.index] = responseHeaders;
                            break;
                        case paramArgsKey:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? parameters?.[argMetadata.key] || undefined
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: parameters?.[argMetadata.key] || undefined,
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                        case routeModelArgsKey:
                            args[argMetadata.index] = routeModel;
                            break;
                        case httpServerArgsKey:
                            args[argMetadata.index] = httpServer;
                            break;
                        default:
                            args[argMetadata.index] = !argMetadata.validationSchema
                                ? context.get(argMetadata.type)
                                : await this.#argumentsResolver({
                                      context: context,
                                      data: context.get(argMetadata.type),
                                      validationSchema: argMetadata.validationSchema,
                                      argumentIndex: argMetadata.index,
                                      funcName: functionName
                                  });
                            break;
                    }
                }

                await handler(...args);
            }
        } else if (type === "CONTROLLER") {
            if (!routeModel) {
                context
                    .setOptions({ isStatic: false })
                    .set(responseStatusArgsKey, 404)
                    .set(responseStatusTextArgsKey, "Not found.");

                return;
            }

            const controllerActionArguments: unknown[] = [];
            const {
                func: controllerAction,
                funcName: controllerActionName,
                argumentsMetadata: controllerActionArgumentsMetadata
            } = routeModel;

            for (const argMetadata of Object.values(controllerActionArgumentsMetadata)) {
                switch (argMetadata.type) {
                    case requestArgsKey:
                        controllerActionArguments[argMetadata.index] = request;
                        break;
                    case requestBodyArgsKey:
                        controllerActionArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? await this.#readBody(request, argMetadata.parser)
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: await this.#readBody(request, argMetadata.parser),
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: controllerActionName
                              });
                        break;
                    case contextArgsKey:
                        controllerActionArguments[argMetadata.index] = !argMetadata.key
                            ? context
                            : context.get(argMetadata.key);
                        break;
                    case requestHeadersArgsKey:
                        controllerActionArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? requestHeaders
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: requestHeaders?.toJSON(),
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: controllerActionName
                              });
                        break;
                    case requestHeaderArgsKey:
                        controllerActionArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? requestHeaders?.get(argMetadata.key) || undefined
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: requestHeaders?.get(argMetadata.key) || undefined,
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: controllerActionName
                              });
                        break;
                    case responseHeadersArgsKey:
                        controllerActionArguments[argMetadata.index] = responseHeaders;
                        break;
                    case paramArgsKey:
                        controllerActionArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? parameters?.[argMetadata.key] || undefined
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: parameters?.[argMetadata.key] || undefined,
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: controllerActionName
                              });
                        break;
                    case routeModelArgsKey:
                        controllerActionArguments[argMetadata.index] = routeModel;
                        break;
                    case httpServerArgsKey:
                        controllerActionArguments[argMetadata.index] = httpServer;
                        break;
                    default:
                        controllerActionArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? context.get(argMetadata.type)
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: context.get(argMetadata.type),
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: controllerActionName
                              });
                        break;
                }
            }

            context.set(responseBodyArgsKey, await controllerAction(...controllerActionArguments), {
                isStatic: false
            });
        } else if (type === "WEBSOCKET") {
            if (!routeModel) {
                return;
            }

            const webSocketUpgradeArguments: unknown[] = [];
            const {
                func: upgradeAction,
                funcName: upgradeActionName,
                argumentsMetadata: upgradeArgumentsMetadata
            } = routeModel;

            for (const argMetadata of Object.values(upgradeArgumentsMetadata)) {
                switch (argMetadata.type) {
                    case requestArgsKey:
                        webSocketUpgradeArguments[argMetadata.index] = request;
                        break;
                    case requestBodyArgsKey:
                        webSocketUpgradeArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? await this.#readBody(request, argMetadata.parser)
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: await this.#readBody(request, argMetadata.parser),
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: upgradeActionName
                              });
                        break;
                    case contextArgsKey:
                        webSocketUpgradeArguments[argMetadata.index] = !argMetadata.key
                            ? context
                            : context.get(argMetadata.key);
                        break;
                    case requestHeadersArgsKey:
                        webSocketUpgradeArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? requestHeaders
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: requestHeaders?.toJSON(),
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: upgradeActionName
                              });
                        break;
                    case requestHeaderArgsKey:
                        webSocketUpgradeArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? requestHeaders?.get(argMetadata.key) || undefined
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: requestHeaders?.get(argMetadata.key) || undefined,
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: upgradeActionName
                              });
                        break;
                    case responseHeadersArgsKey:
                        webSocketUpgradeArguments[argMetadata.index] = responseHeaders;
                        break;
                    case paramArgsKey:
                        webSocketUpgradeArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? parameters?.[argMetadata.key] || undefined
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: parameters?.[argMetadata.key] || undefined,
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: upgradeActionName
                              });
                        break;
                    case routeModelArgsKey:
                        webSocketUpgradeArguments[argMetadata.index] = routeModel;
                        break;
                    case httpServerArgsKey:
                        webSocketUpgradeArguments[argMetadata.index] = httpServer;
                        break;
                    default:
                        webSocketUpgradeArguments[argMetadata.index] = !argMetadata.validationSchema
                            ? context.get(argMetadata.type)
                            : await this.#argumentsResolver({
                                  context: context,
                                  data: context.get(argMetadata.type),
                                  validationSchema: argMetadata.validationSchema,
                                  argumentIndex: argMetadata.index,
                                  funcName: upgradeActionName
                              });
                        break;
                }
            }

            return await upgradeAction(...webSocketUpgradeArguments);
        }

        return;
    }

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
    private serializeResponse({
        status,
        statusText,
        headers,
        data
    }: {
        status?: number;
        statusText?: string;
        headers: Headers;
        data: unknown;
    }): Response {
        const contentType = headers.get("Content-Type") || "text/plain";
        const isEmpty = data === undefined || data === null;
        const inferedStatus = !status ? (isEmpty ? 204 : 200) : status;
        const inferedStatusText = inferStatusText(inferedStatus);

        if (contentType.includes("application/json")) {
            return this.finalizeResponse(
                new Response(
                    isEmpty
                        ? undefined
                        : data instanceof ReadableStream
                          ? data
                          : JSON.stringify(data),
                    {
                        status: inferedStatus,
                        statusText: inferedStatusText,
                        headers: headers
                    }
                )
            );
        }

        if (contentType.includes("text/plain") || contentType.includes("text/html")) {
            return this.finalizeResponse(
                new Response(
                    isEmpty ? undefined : data instanceof ReadableStream ? data : String(data),
                    {
                        status: inferedStatus,
                        statusText: inferedStatusText,
                        headers: headers
                    }
                )
            );
        }

        if (contentType.includes("application/octet-stream")) {
            if (
                data instanceof Uint8Array ||
                data instanceof ArrayBuffer ||
                data instanceof Blob ||
                data instanceof ReadableStream
            ) {
                return this.finalizeResponse(
                    new Response(data as BodyInit, {
                        status: inferedStatus,
                        statusText: inferedStatusText,
                        headers: headers
                    })
                );
            }

            throw new Error("Invalid data type for application/octet-stream");
        }

        if (contentType.includes("multipart/form-data")) {
            if (data instanceof FormData) {
                return this.finalizeResponse(
                    new Response(data, {
                        status: inferedStatus,
                        statusText: inferedStatusText,
                        headers: headers
                    })
                );
            }

            throw new Error("multipart/form-data requires FormData object");
        }

        return this.finalizeResponse(
            new Response(isEmpty ? undefined : String(data), {
                status: inferedStatus,
                statusText: inferedStatusText,
                headers: headers
            })
        );
    }

    /**
     * Adds the headers which every response has
     * @param response response to change
     * @returns the same response
     */
    private finalizeResponse(response: Response) {
        response.headers.set("X-Powered-By", "Bool Typescript");

        return response;
    }
}
