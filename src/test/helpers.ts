import type { ICustomValidator } from "../interfaces";
import type { TApplicationOptions } from "../interfaces";
import type { TConstructor } from "../utils";

import { spyOn } from "bun:test";
import { Application } from "../index";

/**
 * Start an application on a random free port
 */
export const startApp = async (
    rootClass: TConstructor,
    options: Partial<TApplicationOptions> = {},
    validator?: ICustomValidator
) => {
    const app = await Application.create(rootClass, { ...options, port: 0 });

    validator && app.useValidator(validator);

    const serve = spyOn(Bun, "serve");

    try {
        await app.listen();

        const server = serve.mock.results[0]?.value as ReturnType<typeof Bun.serve>;

        return {
            url: `http://localhost:${server.port}`,
            webSocketUrl: `ws://localhost:${server.port}`,
            stop: () => server.stop(true)
        };
    } finally {
        serve.mockRestore();
    }
};

/**
 * Silence a console method while running a function, then return its calls
 */
export const muteConsole = async (method: "debug" | "error" | "info" | "warn", run: () => unknown) => {
    const spy = spyOn(console, method).mockImplementation(() => undefined);

    try {
        await run();

        return [...spy.mock.calls];
    } finally {
        spy.mockRestore();
    }
};
