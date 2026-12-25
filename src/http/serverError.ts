import type { TServerErrorStatuses } from "../constants";

import { inferStatusText } from "../utils";

/**
 * Error which makes the application answer with a 5xx status.
 * Throw it from any handler to stop the request.
 * @template T type of the data sent with the error
 */
export class HttpServerError<T = unknown> extends Error {
    public readonly httpCode: TServerErrorStatuses;
    public readonly message: string;
    public readonly data: T | undefined;

    /**
     * Creates a server error
     * @param options values of the error
     * @param options.httpCode 5xx status code of the response
     * @param options.data extra data which describes the error
     * @param options.message message of the error, the default text of the status is used when it is empty
     */
    constructor({
        httpCode,
        data,
        message
    }: {
        httpCode: TServerErrorStatuses;
        data?: T;
        message?: string;
    }) {
        super();

        this.httpCode = httpCode;
        this.message = !message?.trim() ? inferStatusText(httpCode) : message.trim();
        this.data = data;
    }
}
