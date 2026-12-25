import type { TServerErrorStatuses } from "../constants";
/**
 * Error which makes the application answer with a 5xx status.
 * Throw it from any handler to stop the request.
 * @template T type of the data sent with the error
 */
export declare class HttpServerError<T = unknown> extends Error {
    readonly httpCode: TServerErrorStatuses;
    readonly message: string;
    readonly data: T | undefined;
    /**
     * Creates a server error
     * @param options values of the error
     * @param options.httpCode 5xx status code of the response
     * @param options.data extra data which describes the error
     * @param options.message message of the error, the default text of the status is used when it is empty
     */
    constructor({ httpCode, data, message }: {
        httpCode: TServerErrorStatuses;
        data?: T;
        message?: string;
    });
}
