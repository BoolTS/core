import type { TClientErrorStatuses } from "../constants";

import { inferStatusText } from "../utils";

/**
 * Error which makes the application answer with a 4xx status.
 * Throw it from any handler to stop the request.
 * @template K type of the data sent with the error
 */
export class HttpClientError<K = unknown> extends Error {
    public readonly httpCode: TClientErrorStatuses;
    public readonly message: string;
    public readonly data: K | undefined;

    /**
     * Creates a client error
     * @param options values of the error
     * @param options.httpCode 4xx status code of the response
     * @param options.data extra data which describes the error
     * @param options.message message of the error, the default text of the status is used when it is empty
     */
    constructor({
        httpCode,
        data,
        message
    }: {
        httpCode: TClientErrorStatuses;
        data?: K;
        message?: string;
    }) {
        super();

        this.httpCode = httpCode;
        this.message = !message?.trim() ? inferStatusText(httpCode) : message.trim();
        this.data = data;
    }
}
