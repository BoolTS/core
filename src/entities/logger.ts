import type { TAnsiColor } from "../utils";

import { ansiText } from "../utils";

const timestampFormat = new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "numeric",
    second: "numeric"
});

/**
 * Writes colored lines with the process id, time, level and context of each message
 */
export class Logger {
    /**
     * Creates a logger
     * @param context name shown before each message, usually the name of a class
     */
    constructor(private readonly context?: string) {}

    /**
     * Writes an information message
     * @param message text, error or any other value to write
     * @param details extra values to write after the message
     */
    public log(message: unknown, ...details: Array<unknown>) {
        console.info(...this.#format("LOG", "green", message, details));
    }

    /**
     * Writes a warning message
     * @param message text, error or any other value to write
     * @param details extra values to write after the message
     */
    public warn(message: unknown, ...details: Array<unknown>) {
        console.warn(...this.#format("WARN", "yellow", message, details));
    }

    /**
     * Writes an error message
     * @param message text, error or any other value to write
     * @param details extra values to write after the message
     */
    public error(message: unknown, ...details: Array<unknown>) {
        console.error(...this.#format("ERROR", "red", message, details));
    }

    /**
     * Writes a debug message
     * @param message text, error or any other value to write
     * @param details extra values to write after the message
     */
    public debug(message: unknown, ...details: Array<unknown>) {
        console.debug(...this.#format("DEBUG", "magenta", message, details));
    }

    /**
     * Creates the values to write.
     * An error is shown by its message, followed by the error itself with its stack.
     * @param level name of the level
     * @param color color of the level
     * @param message text, error or any other value to write
     * @param details extra values to write after the message
     * @returns colored line, followed by the values which are not text
     */
    #format(level: string, color: TAnsiColor, message: unknown, details: Array<unknown>) {
        const header = [
            ansiText(`[Bool] ${process.pid}  -`, color),
            timestampFormat.format(new Date()),
            ansiText(level.padStart(7), color),
            this.context && ansiText(`[${this.context}]`, "yellow")
        ]
            .filter(Boolean)
            .join(" ");

        if (typeof message === "string") {
            return [`${header} ${ansiText(message, color)}`, ...details];
        }

        return message instanceof Error
            ? [`${header} ${ansiText(message.message, color)}`, message, ...details]
            : [header, message, ...details];
    }
}

export default Logger;
