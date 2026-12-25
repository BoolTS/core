import type { IContext, ICustomValidator, THttpRouteModel } from "../index";

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import {
    Context,
    Controller,
    Delete,
    Get,
    HttpClientError,
    HttpServer,
    Keys,
    Module,
    Options,
    Param,
    Params,
    Patch,
    Post,
    Put,
    Query,
    Request as Req,
    RequestBody,
    RequestHeader,
    RequestHeaders,
    ResponseHeaders,
    RouteModel,
    ValidationFailed
} from "../index";
import { muteConsole, startApp } from "./helpers";

const validator: ICustomValidator<unknown, z.ZodType> = {
    validate: async (data, schema) => {
        const result = await schema.safeParseAsync(data);

        return result.success ? result.data : new ValidationFailed(result.error.issues);
    }
};

class ItemSchema {}

@Controller("items")
class ItemController {
    @Get()
    list(@Query() query: unknown, @ResponseHeaders() headers: Headers) {
        headers.set("Content-Type", "application/json");

        return { query };
    }

    @Get("arguments/:id")
    readArguments(
        @Param("id") id: string,
        @Params() params: Record<string, string>,
        @RequestHeader("x-test") header: string,
        @RequestHeaders() requestHeaders: Headers,
        @Req() request: Request,
        @HttpServer() server: { port: number },
        @RouteModel() routeModel: THttpRouteModel,
        @Context() context: IContext,
        @Context(Keys.queryArgsKey) query: unknown,
        @ResponseHeaders() headers: Headers
    ) {
        headers.set("Content-Type", "application/json");

        return {
            id,
            params: { ...params },
            header,
            sameHeader: requestHeaders.get("x-test"),
            method: request.method,
            hasPort: server.port > 0,
            funcName: routeModel.funcName,
            hasContext: context.has(Keys.requestArgsKey, { isStatic: true }),
            query
        };
    }

    @Get("empty")
    empty() {}

    @Get("falsy/:type/:name")
    falsy(
        @Param("type") type: string,
        @Param("name") name: string,
        @ResponseHeaders() headers: Headers
    ) {
        headers.set("Content-Type", type === "json" ? "application/json" : `text/${type}`);

        return { zero: 0, false: false, empty: "", null: null }[name];
    }

    @Post("falsy")
    createFalsy() {
        return false;
    }

    @Get("text")
    text() {
        return "text";
    }

    @Get("bytes")
    bytes(@ResponseHeaders() headers: Headers) {
        headers.set("Content-Type", "application/octet-stream");

        return new Uint8Array([1, 2, 3]);
    }

    @Get("invalid-bytes")
    invalidBytes(@ResponseHeaders() headers: Headers) {
        headers.set("Content-Type", "application/octet-stream");

        return "text";
    }

    @Get("status")
    status(@Context() context: IContext) {
        context.set(Keys.responseStatusArgsKey, 202, { isStatic: false });

        return "accepted";
    }

    @Get("client-error")
    clientError() {
        throw new HttpClientError({ httpCode: 409, message: "Taken" });
    }

    @Get("bigint-error")
    bigintError() {
        throw new HttpClientError({ httpCode: 409, message: "Taken", data: { id: 1n } });
    }

    @Get("circular-error")
    circularError() {
        const cause: Record<string, unknown> = {};

        cause["self"] = cause;

        throw new Error("circular", { cause });
    }

    @Get("crash")
    async crash() {
        throw new TypeError("crash");
    }

    @Post()
    create(@RequestBody(z.object({ name: z.string().trim() })) body: { name: string }) {
        return body.name;
    }

    @Post("raw")
    raw(@RequestBody(undefined, "text") body: string) {
        return body;
    }

    @Post("dynamic-schema")
    dynamicSchema(
        @RequestBody((context: IContext) =>
            context.has(Keys.requestArgsKey, { isStatic: true }) ? z.number() : z.string()
        )
        body: number
    ) {
        return body + 1;
    }

    @Post("json")
    json(@RequestBody() body: unknown) {
        return typeof body;
    }

    @Post("form")
    form(@RequestBody(undefined, "formData") body: FormData) {
        return body.get("name");
    }

    @Post("read-twice")
    readTwice(@RequestBody() _first: unknown, @RequestBody() _second: unknown) {}

    @Post("function-schema")
    functionSchema(
        @RequestBody(function () {
            return z.number();
        })
        body: number
    ) {
        return body;
    }

    @Post("class-schema")
    classSchema(@RequestBody(ItemSchema) body: unknown) {
        return body;
    }

    @Post("broken-schema")
    brokenSchema(
        @RequestBody(() => {
            throw new Error("broken");
        })
        _body: unknown
    ) {}

    @Put(":id")
    put(@Param("id", z.coerce.number()) id: number) {
        return typeof id;
    }

    @Patch(":id")
    patch() {
        return "patched";
    }

    @Delete(":id")
    delete() {
        return "deleted";
    }

    @Options(":id")
    options() {
        return "unreachable";
    }
}

@Module({ prefix: "v1", controllers: [ItemController] })
class ItemModule {}

describe("http application", () => {
    let app: Awaited<ReturnType<typeof startApp>>;

    const request = (path: string, init?: RequestInit) => fetch(`${app.url}/api/v1${path}`, init);
    const post = (path: string, body: unknown) =>
        request(path, { method: "POST", body: JSON.stringify(body) });

    beforeAll(async () => {
        app = await startApp(ItemModule, { prefix: "api" }, validator);
    });

    afterAll(() => app.stop());

    test("resolves application, module and controller prefixes", async () => {
        const response = await request("/items?a[b]=1&c=2");

        expect(response.status).toBe(200);
        expect(response.headers.get("x-powered-by")).toBe("Bool Typescript");
        expect(await response.json()).toEqual({ query: { a: { b: "1" }, c: "2" } });
        expect((await fetch(`${app.url}/items`)).status).toBe(404);
    });

    test("injects every kind of argument", async () => {
        const response = await request("/items/arguments/9?q=1", { headers: { "x-test": "yes" } });

        expect(await response.json()).toEqual({
            id: "9",
            params: { id: "9" },
            header: "yes",
            sameHeader: "yes",
            method: "GET",
            hasPort: true,
            funcName: "readArguments",
            hasContext: true,
            query: { q: "1" }
        });
    });

    test("infers response status", async () => {
        expect((await request("/items/empty")).status).toBe(204);
        expect((await request("/items/text")).status).toBe(200);
        expect((await post("/items", { name: "a" })).status).toBe(201);
        expect((await request("/items/status")).status).toBe(202);
        expect((await request("/items/missing/route")).status).toBe(404);
    });

    test.each([
        ["json", "zero", 200, "0"],
        ["json", "false", 200, "false"],
        ["json", "empty", 200, '""'],
        ["json", "null", 204, ""],
        ["json", "undefined", 204, ""],
        ["plain", "zero", 200, "0"],
        ["plain", "false", 200, "false"],
        ["plain", "empty", 200, ""],
        ["plain", "null", 204, ""],
        ["css", "zero", 200, "0"],
        ["css", "undefined", 204, ""]
    ])("sends falsy data as %s: %s", async (type, name, status, body) => {
        const response = await request(`/items/falsy/${type}/${name}`);

        expect(response.status).toBe(status);
        expect(await response.text()).toBe(body);
    });

    test("sends falsy data of a POST request", async () => {
        const response = await post("/items/falsy", {});

        expect(response.status).toBe(201);
        expect(await response.text()).toBe("false");
    });

    test("serializes binary bodies", async () => {
        expect(await (await request("/items/bytes")).bytes()).toEqual(new Uint8Array([1, 2, 3]));

        await muteConsole("error", async () =>
            expect((await request("/items/invalid-bytes")).status).toBe(500)
        );
    });

    test("dispatches by method", async () => {
        expect(await (await request("/items/1", { method: "PUT" })).text()).toBe("number");
        expect(await (await request("/items/1", { method: "PATCH" })).text()).toBe("patched");
        expect(await (await request("/items/1", { method: "DELETE" })).text()).toBe("deleted");
    });

    test("converts errors to responses", async () => {
        const clientError = await request("/items/client-error");
        expect(clientError.status).toBe(409);
        expect(await clientError.json()).toMatchObject({ httpCode: 409, message: "Taken" });
    });

    test.each([
        ["GET", "/items/crash", "crash"],
        ["POST", "/items/broken-schema", "broken"]
    ])("hides details of unexpected errors: %s %s", async (method, path, secret) => {
        const body = method === "POST" ? "1" : undefined;
        const calls = await muteConsole("error", async () => {
            const response = await request(path, { method, body });
            const text = await response.text();

            expect(response.status).toBe(500);
            expect(JSON.parse(text).httpCode).toBe(500);
            expect(text).not.toContain(`"${secret}"`);
        });

        expect(calls).toHaveLength(1);
        expect((calls[0]?.[1] as Error).message).toBe(secret);
    });

    test("sends details of unexpected errors in debug mode", async () => {
        const debugApp = await startApp(ItemModule, { debug: true }, validator);

        try {
            await muteConsole("error", async () => {
                const crash = await fetch(`${debugApp.url}/v1/items/crash`);
                const broken = await fetch(`${debugApp.url}/v1/items/broken-schema`, {
                    method: "POST",
                    body: "1"
                });

                expect(await crash.json()).toEqual({ message: "crash", code: "TypeError" });
                expect((await broken.json()).data[0].message).toBe("broken");
            });
        } finally {
            debugApp.stop();
        }
    });

    test("validates arguments", async () => {
        expect(await (await post("/items", { name: " bool " })).text()).toBe("bool");

        const invalid = await post("/items", { name: 1 });

        expect(invalid.status).toBe(400);
        expect((await invalid.json()).data[0].path).toEqual(["name"]);
        expect((await request("/items/abc", { method: "PUT" })).status).toBe(400);
    });

    test.each([
        ["/items/json", "{bad"],
        ["/items/json", ""],
        ["/items", "{bad"],
        ["/items/form", "not a form"]
    ])("responds 400 without logs when the body is malformed: %s %j", async (path, body) => {
        const calls = await muteConsole("error", async () => {
            const response = await request(path, { method: "POST", body });

            expect(response.status).toBe(400);
            expect((await response.json()).message).toStartWith("Can not parse the request body");
        });

        expect(calls).toHaveLength(0);
    });

    test("responds 400 when the host is invalid", async () => {
        const { port } = new URL(app.url);
        const response = await new Promise<string>((resolve, reject) => {
            const socket = createConnection(Number(port), "localhost", () =>
                socket.write(
                    "GET /api/v1/items/text HTTP/1.1\r\nHost: a b[\r\nConnection: close\r\n\r\n"
                )
            );

            socket.once("data", (data) => {
                socket.destroy();
                resolve(String(data));
            });
            socket.once("error", reject);
        });

        expect(response).toStartWith("HTTP/1.1 400");
        expect(response).toContain("X-Powered-By: Bool Typescript");
    });

    test("reads valid bodies and keeps the error of a body which is read twice", async () => {
        const form = new FormData();

        form.set("name", "bool");

        expect(await (await post("/items/json", { a: 1 })).text()).toBe("object");
        expect(
            await (await request("/items/form", { method: "POST", body: form })).text()
        ).toBe("bool");

        const calls = await muteConsole("error", async () =>
            expect((await post("/items/read-twice", {})).status).toBe(500)
        );

        expect(calls).toHaveLength(1);
    });

    test("supports schema factories and body parsers", async () => {
        expect(await (await post("/items/dynamic-schema", 1)).text()).toBe("2");
        expect((await post("/items/dynamic-schema", "1")).status).toBe(400);
        expect(await (await post("/items/function-schema", 1)).text()).toBe("1");
        expect((await post("/items/function-schema", "1")).status).toBe(400);
        expect(
            await (await request("/items/raw", { method: "POST", body: "raw" })).text()
        ).toBe("raw");
    });
});

describe("errors which can not be converted as they are", () => {
    test.each([
        ["bigint-error", false, 409, { httpCode: 409, message: "Taken" }],
        ["bigint-error", true, 409, { httpCode: 409, message: "Taken" }],
        ["circular-error", false, 500, { httpCode: 500, message: "Internal Server Error" }],
        ["circular-error", true, 500, { message: "circular", code: "Error" }]
    ])("%s keeps its status and message, debug: %p", async (path, debug, status, body) => {
        const app = await startApp(ItemModule, { debug });

        try {
            await muteConsole("error", async () => {
                const response = await fetch(`${app.url}/v1/items/${path}`);

                expect(response.status).toBe(status);
                expect(response.headers.get("access-control-allow-origin")).toBe("*");
                expect(await response.json()).toEqual(body);
            });
        } finally {
            app.stop();
        }
    });

    test("responds 400 when the query exceeds a limit, except for preflight requests", async () => {
        const app = await startApp(ItemModule, {
            queryParser: { parameterLimit: 1, throwOnLimitExceeded: true }
        });
        const url = `${app.url}/v1/items?a=1&b=2`;

        try {
            const response = await fetch(url);

            expect(response.status).toBe(400);
            expect((await response.json()).message).toContain("Parameter limit exceeded");
            expect((await fetch(url, { method: "OPTIONS" })).status).toBe(204);
            expect((await fetch(`${app.url}/v1/items?a=1`)).status).toBe(200);
        } finally {
            app.stop();
        }
    });
});

describe("class schemas", () => {
    test("are given to the validator", async () => {
        const schemas: unknown[] = [];
        const app = await startApp(
            ItemModule,
            {},
            {
                validate: (_data, schema) => {
                    schemas.push(schema);

                    return new ValidationFailed("invalid");
                }
            }
        );

        try {
            const response = await fetch(`${app.url}/v1/items/class-schema`, {
                method: "POST",
                body: "1"
            });

            expect(response.status).toBe(400);
            expect(schemas).toEqual([ItemSchema]);
        } finally {
            app.stop();
        }
    });
});

describe("cors", () => {
    test("allows every origin by default", async () => {
        const app = await startApp(ItemModule);

        try {
            const response = await fetch(`${app.url}/v1/items`, { method: "OPTIONS" });

            expect(response.status).toBe(204);
            expect(response.headers.get("access-control-allow-origin")).toBe("*");
            expect(response.headers.get("access-control-allow-headers")).toBe("*");
            expect(response.headers.get("access-control-allow-credentials")).toBeNull();
            expect(response.headers.get("vary")).toBeNull();
        } finally {
            app.stop();
        }
    });

    test("restricts origins, methods and headers", async () => {
        const app = await startApp(ItemModule, {
            cors: {
                credentials: true,
                origins: ["https://a.test", "https://b.test"],
                methods: ["GET", "OPTIONS"],
                headers: ["x-a", "x-b"]
            }
        });
        const preflight = (origin: string) =>
            fetch(`${app.url}/v1/items`, { method: "OPTIONS", headers: { origin } });

        try {
            const allowed = await preflight("https://b.test");
            const denied = await preflight("https://c.test");

            expect(allowed.status).toBe(204);
            expect(allowed.headers.get("access-control-allow-origin")).toBe("https://b.test");
            expect(allowed.headers.get("access-control-allow-credentials")).toBe("true");
            expect(allowed.headers.get("access-control-allow-methods")).toBe("GET, OPTIONS");
            expect(allowed.headers.get("access-control-allow-headers")).toBe("x-a, x-b");
            expect(allowed.headers.get("vary")).toBe("Origin");
            expect(denied.headers.get("vary")).toBe("Origin");
            expect(denied.status).toBe(417);
            expect(denied.headers.get("access-control-allow-origin")).toBe("https://a.test");
            expect((await fetch(`${app.url}/v1/items`, { method: "POST" })).status).toBe(405);
        } finally {
            app.stop();
        }
    });
});

describe("static files", () => {
    test("serves files with headers and falls through to controllers", async () => {
        const path = await mkdtemp(join(tmpdir(), "bool-core-"));

        await Bun.write(join(path, "hello.txt"), "hello");

        const app = await startApp(ItemModule, {
            static: { path, headers: { "x-static": "1" }, cacheTimeInSeconds: 60 }
        });

        try {
            for (let i = 0; i < 2; i++) {
                const response = await fetch(`${app.url}/hello.txt`);

                expect(await response.text()).toBe("hello");
                expect(response.headers.get("x-static")).toBe("1");
                expect(response.headers.get("content-type")).toContain("text/plain");
            }

            expect(await (await fetch(`${app.url}/v1/items/text`)).text()).toBe("text");
            expect((await fetch(`${app.url}/missing.txt`)).status).toBe(404);
        } finally {
            app.stop();
            await rm(path, { recursive: true, force: true });
        }
    });

    test.each([
        ["is omitted by default", {}, null],
        ["uses cacheTimeInSeconds", { cacheTimeInSeconds: 60 }, "public, max-age=60"],
        ["supports zero", { cacheTimeInSeconds: 0 }, "public, max-age=0"],
        [
            "prefers configured headers",
            { cacheTimeInSeconds: 60, headers: { "cache-control": "no-store" } },
            "no-store"
        ]
    ])("Cache-Control %s", async (_name, options, expected) => {
        const path = await mkdtemp(join(tmpdir(), "bool-core-"));

        await Bun.write(join(path, "hello.txt"), "before");

        const app = await startApp(ItemModule, { static: { path, ...options } });

        try {
            const response = await fetch(`${app.url}/hello.txt`);

            expect(response.headers.get("cache-control")).toBe(expected);
            expect(await response.text()).toBe("before");

            await Bun.write(join(path, "hello.txt"), "after");

            expect(await (await fetch(`${app.url}/hello.txt`)).text()).toBe("after");
            expect(
                (await fetch(`${app.url}/missing.txt`)).headers.get("cache-control")
            ).toBeNull();
        } finally {
            app.stop();
            await rm(path, { recursive: true, force: true });
        }
    });
});

describe("logs", () => {
    test("logs configured methods only", async () => {
        const app = await startApp(ItemModule, { log: { methods: ["GET"] } });

        try {
            const calls = await muteConsole("info", async () => {
                await fetch(`${app.url}/v1/items/text`);
                await fetch(`${app.url}/v1/items/1`, { method: "DELETE" });
                await fetch(`${app.url}/v1/items/client-error`);
                await fetch(`${app.url}/missing`);
            });
            const lines = calls.map(([line]) => Bun.stripANSI(String(line)));

            expect(lines).toHaveLength(3);
            expect(lines[0]).toMatch(
                /^\[Bool\] \d+  - .+     LOG \[Http\] GET \/v1\/items\/text 200 \d+\.\d\dms \S+$/
            );
            expect(lines[1]).toContain("GET /v1/items/client-error 409");
            expect(lines[2]).toContain("GET /missing 404");
        } finally {
            app.stop();
        }
    });
});
