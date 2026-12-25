export type THttpMethods = "GET" | "HEAD" | "POST" | "PUT" | "DELETE" | "CONNECT" | "OPTIONS" | "TRACE" | "PATCH";
export declare const httpMethods: Array<THttpMethods>;
export declare const httpMethodsStandardization: (method: string) => method is THttpMethods;
/**
 * Creates the JSON response of an error.
 * Details which can not be converted to JSON are left out, the status and message are kept.
 * @param data error, or any other value which was thrown
 * @param headers headers of the response, their content type becomes JSON
 * @returns response with the status of an HTTP error, or 500 for any other value
 */
export declare const jsonErrorInfer: (data: unknown, headers?: Headers) => Response;
export * from "./clientError";
export * from "./serverError";
