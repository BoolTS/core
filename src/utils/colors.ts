const ansiCodes = Object.freeze({
    red: "31",
    green: "32",
    yellow: "33",
    blue: "34",
    magenta: "35",
    cyan: "36",
    gray: "90"
});

export type TAnsiColor = keyof typeof ansiCodes;

/**
 * Colors a text with the 16 basic ANSI colors, which terminals and log viewers support the most.
 * Colors do not depend on the terminal, because servers usually write logs to a pipe or a file.
 * Set the `NO_COLOR` environment variable to turn them off.
 * @param text text to color
 * @param color color of the text
 * @returns colored text, or the same text when colors are off
 */
export const ansiText = (text: string, color: TAnsiColor) =>
    process.env["NO_COLOR"] ? text : `\x1b[${ansiCodes[color]}m${text}\x1b[39m`;
