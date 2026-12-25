import { Logger } from "../entities/logger";
import { HttpClientError } from "./clientError";
import { HttpServerError } from "./serverError";

export type THttpMethods =
    "GET" | "HEAD" | "POST" | "PUT" | "DELETE" | "CONNECT" | "OPTIONS" | "TRACE" | "PATCH";

export const httpMethods: Array<THttpMethods> = [
    "GET",
    "HEAD",
    "POST",
    "PUT",
    "DELETE",
    "CONNECT",
    "OPTIONS",
    "TRACE",
    "PATCH"
];

export const httpMethodsStandardization = (method: string): method is THttpMethods =>
    !!httpMethods.find((httpMethod) => httpMethod === method);

const logger = new Logger("Http");

/**
 * Converts data to JSON.
 * Data which JSON does not support, such as BigInt or circular references, goes to the console.
 * @param data data to convert
 * @param fallback data to use when the conversion fails
 * @returns JSON text, or undefined when the data is undefined
 */
const safeStringify = (data: unknown, fallback: unknown) => {
    try {
        return JSON.stringify(data);
    } catch (error) {
        logger.error(error);

        return JSON.stringify(fallback);
    }
};

/**
 * Creates the JSON response of an error.
 * Details which can not be converted to JSON are left out, the status and message are kept.
 * @param data error, or any other value which was thrown
 * @param headers headers of the response, their content type becomes JSON
 * @returns response with the status of an HTTP error, or 500 for any other value
 */
export const jsonErrorInfer = (data: unknown, headers: Headers = new Headers()) => {
    headers.set("Content-Type", "application/json");

    if (data instanceof HttpClientError || data instanceof HttpServerError) {
        const { httpCode, message } = data;

        return new Response(safeStringify(data, { httpCode, message }), {
            status: httpCode,
            statusText: message,
            headers: headers
        });
    }

    const options = {
        status: 500,
        statusText: "INTERNAL SERVER ERROR",
        headers: headers
    };

    if (data instanceof Error) {
        const { message, name: code, cause } = data;

        return new Response(safeStringify({ message, code, cause }, { message, code }), options);
    }

    switch (typeof data) {
        case "object":
            return new Response(
                safeStringify(data, { message: "Internal Server Error" }),
                options
            );
        case "string":
            return new Response(JSON.stringify({ message: data }), options);
        case "number":
            return new Response(JSON.stringify({ code: data }), options);
        default:
            return new Response(undefined, options);
    }
};

export * from "./clientError";
export * from "./serverError";
