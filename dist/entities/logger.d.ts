/**
 * Writes colored lines with the process id, time, level and context of each message
 */
export declare class Logger {
    #private;
    private readonly context?;
    /**
     * Creates a logger
     * @param context name shown before each message, usually the name of a class
     */
    constructor(context?: string | undefined);
    /**
     * Writes an information message
     * @param message text, error or any other value to write
     * @param details extra values to write after the message
     */
    log(message: unknown, ...details: Array<unknown>): void;
    /**
     * Writes a warning message
     * @param message text, error or any other value to write
     * @param details extra values to write after the message
     */
    warn(message: unknown, ...details: Array<unknown>): void;
    /**
     * Writes an error message
     * @param message text, error or any other value to write
     * @param details extra values to write after the message
     */
    error(message: unknown, ...details: Array<unknown>): void;
    /**
     * Writes a debug message
     * @param message text, error or any other value to write
     * @param details extra values to write after the message
     */
    debug(message: unknown, ...details: Array<unknown>): void;
}
export default Logger;
