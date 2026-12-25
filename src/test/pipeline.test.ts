import type { IContext, IGuard } from "../index";

import { beforeEach, describe, expect, test } from "bun:test";
import {
    Application,
    BoolFactory,
    Container,
    Context,
    Controller,
    Get,
    Guard,
    Inject,
    Injectable,
    Interceptor,
    Keys,
    Middleware,
    Module,
    RequestHeader
} from "../index";
import { muteConsole, startApp } from "./helpers";

const events: string[] = [];

const createMiddleware = (name: string) => {
    @Middleware()
    class AnyMiddleware {
        start() {
            events.push(`${name}:start`);
        }

        async end() {
            events.push(`${name}:end`);
        }
    }

    return AnyMiddleware;
};

const createInterceptor = (name: string) => {
    @Interceptor()
    class AnyInterceptor {
        async open() {
            events.push(`${name}:open`);
        }

        close() {
            events.push(`${name}:close`);
        }
    }

    return AnyInterceptor;
};

@Guard()
class HeaderGuard implements IGuard {
    enforce(@RequestHeader("x-guard") value?: string) {
        events.push("guard");

        return value === "forbidden" ? "FORBIDDEN" : value === "allow";
    }
}

@Controller()
class MainController {
    @Get()
    index() {
        events.push("controller");

        return "ok";
    }
}

@Module({
    controllers: [MainController],
    guards: [HeaderGuard],
    middlewares: [createMiddleware("m2")],
    interceptors: [createInterceptor("i2")]
})
class MainModule {}

@Container({
    modules: [MainModule],
    middlewares: [createMiddleware("m1")],
    interceptors: [createInterceptor("i1")]
})
class MainContainer {}

const call = async (
    options: Parameters<typeof startApp>[1],
    path = "/",
    headers: Record<string, string> = { "x-guard": "allow" }
) => {
    const app = await startApp(MainContainer, options);

    try {
        const response = await fetch(`${app.url}${path}`, { headers });

        return { status: response.status, body: await response.text() };
    } finally {
        app.stop();
    }
};

beforeEach(() => {
    events.length = 0;
});

describe("pipeline", () => {
    test("runs in FIFO order by default", async () => {
        expect(await call({})).toEqual({ status: 200, body: "ok" });
        expect(events).toEqual([
            "m1:start",
            "m2:start",
            "guard",
            "i1:open",
            "i2:open",
            "controller",
            "i1:close",
            "i2:close",
            "m1:end",
            "m2:end"
        ]);
    });

    test("runs closing steps in FILO order when configured", async () => {
        await call({
            pipelineStrategy: {
                type: "SIMPLE",
                targets: { middlewares: "FILO", interceptors: "FILO" }
            }
        });

        expect(events).toEqual([
            "m1:start",
            "m2:start",
            "guard",
            "i1:open",
            "i2:open",
            "controller",
            "i2:close",
            "i1:close",
            "m2:end",
            "m1:end"
        ]);
    });

    test("guards stop the request but end middlewares still run", async () => {
        expect((await call({}, "/", {})).status).toBe(401);
        expect((await call({}, "/", { "x-guard": "forbidden" })).status).toBe(403);
        expect(events).not.toContain("controller");
        expect(events).not.toContain("i1:open");
        expect(events.filter((event) => event === "m2:end")).toHaveLength(2);
    });

    test("only middlewares run when no route matches", async () => {
        expect((await call({}, "/missing")).status).toBe(404);
        expect(events).toEqual(["m1:start", "m2:start", "m1:end", "m2:end"]);
    });

    test("an interceptor can replace the response body", async () => {
        @Interceptor()
        class ReplaceInterceptor {
            close(@Context() context: IContext) {
                const body = context.get(Keys.responseBodyArgsKey, { isStatic: false });

                context.set(Keys.responseBodyArgsKey, `[${body}]`, { isStatic: false });
            }
        }

        @Module({ controllers: [MainController], interceptors: [ReplaceInterceptor] })
        class ReplaceModule {}

        const app = await startApp(ReplaceModule);

        try {
            expect(await (await fetch(app.url)).text()).toBe("[ok]");
        } finally {
            app.stop();
        }
    });
});

describe("bootstrap", () => {
    test("rejects classes which are not a container or module", () => {
        expect(() => new Application(class Plain {}, { port: 0 })).toThrow(
            "is not a container or module"
        );
        expect(BoolFactory(class Plain {}, { port: 0 })).rejects.toThrow(
            "is not a container or module"
        );
    });

    test("merges configs and injects loaders", async () => {
        const configKey = Symbol("config");
        const received: unknown[] = [];

        @Injectable()
        class Service {
            constructor(
                @Inject(configKey) config: unknown,
                @Inject("database") database: unknown
            ) {
                received.push(config, database);
            }
        }

        @Module({
            config: { key: configKey, value: async () => ({ b: 2, c: 2 }) },
            loaders: {
                database: async ({ config }) => ["database", { config }]
            },
            dependencies: [Service]
        })
        class ConfigModule {}

        await muteConsole("info", () =>
            Application.create(ConfigModule, { port: 0, config: () => ({ a: 1, b: 1 }) })
        );

        const config = { a: 1, b: 2, c: 2 };

        expect(received).toEqual([config, { config }]);
    });

    test("fails when a loader fails", async () => {
        @Module({
            loaders: {
                database: () => {
                    throw new Error("offline");
                }
            }
        })
        class FailedModule {}

        const calls = await muteConsole("error", () =>
            expect(Application.create(FailedModule, { port: 0 })).rejects.toThrow("offline")
        );

        expect(String(calls[0]?.[0])).toContain("Loader [database] initialization failed");
    });

    test("resolves the application only once", async () => {
        const app = await Application.create(MainContainer, { port: 0 });

        expect(await app.preLaunch()).toBe(await app.preLaunch());
    });
});
