import type { TWebSocketEventHandlerMetadata } from "../decorators";

/**
 * Handler of one event of a webSocket, such as open, message or close
 */
export class WebSocketRoute {
    public readonly eventName: string;
    public readonly metadata: TWebSocketEventHandlerMetadata;
    private _context: Object | undefined = undefined;

    /**
     * Creates a route for one webSocket event
     * @param options values of the route
     * @param options.eventName name of the event
     * @param options.metadata method, descriptor and arguments collected by the decorators
     */
    constructor({
        eventName,
        metadata
    }: {
        eventName: string;
        metadata: TWebSocketEventHandlerMetadata;
    }) {
        this.eventName = eventName;
        this.metadata = metadata;
    }

    /**
     * Sets the instance which the handler uses as `this`.
     * The handler itself is bound when `execute` is called.
     * @param instance instance of the webSocket class
     * @returns this route
     */
    public bind(instance: Object): ThisType<WebSocketRoute> {
        this._context = instance;

        return this;
    }

    /**
     * Binds the handler to the instance, if there is one, and exposes its metadata.
     * The original metadata is not changed, because every application of the same class shares it.
     * @returns frozen metadata of the event handler
     */
    public execute(): Readonly<TWebSocketEventHandlerMetadata> {
        const { descriptor } = this.metadata;

        return Object.freeze({
            methodName: this.metadata.methodName,
            descriptor:
                !this._context || typeof descriptor.value !== "function"
                    ? descriptor
                    : { ...descriptor, value: descriptor.value.bind(this._context) },
            arguments: this.metadata.arguments
        });
    }
}

export default WebSocketRoute;
