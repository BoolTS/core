/**
 * Result which a custom validator returns when the data is invalid.
 * The application turns it into a 400 response.
 */
export declare class ValidationFailed {
    readonly error?: unknown;
    /**
     * Creates a failed validation result
     * @param error details of the failure, sent as the data of the response
     */
    constructor(error?: unknown);
}
export default ValidationFailed;
