import type { TWebSocketEventHandlerMetadata } from "../decorators";
/**
 * Handler of one event of a webSocket, such as open, message or close
 */
export declare class WebSocketRoute {
    readonly eventName: string;
    readonly metadata: TWebSocketEventHandlerMetadata;
    private _context;
    /**
     * Creates a route for one webSocket event
     * @param options values of the route
     * @param options.eventName name of the event
     * @param options.metadata method, descriptor and arguments collected by the decorators
     */
    constructor({ eventName, metadata }: {
        eventName: string;
        metadata: TWebSocketEventHandlerMetadata;
    });
    /**
     * Sets the instance which the handler uses as `this`.
     * The handler itself is bound when `execute` is called.
     * @param instance instance of the webSocket class
     * @returns this route
     */
    bind(instance: Object): ThisType<WebSocketRoute>;
    /**
     * Binds the handler to the instance, if there is one, and exposes its metadata.
     * The original metadata is not changed, because every application of the same class shares it.
     * @returns frozen metadata of the event handler
     */
    execute(): Readonly<TWebSocketEventHandlerMetadata>;
}
export default WebSocketRoute;
