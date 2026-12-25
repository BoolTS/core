/**
 * Result which a custom validator returns when the data is invalid.
 * The application turns it into a 400 response.
 */
export class ValidationFailed {
    /**
     * Creates a failed validation result
     * @param error details of the failure, sent as the data of the response
     */
    constructor(public readonly error?: unknown) {}
}

export default ValidationFailed;
