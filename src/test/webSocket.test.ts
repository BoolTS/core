import type { ServerWebSocket } from "bun";
import type { ICustomValidator, IGuard, TWebSocketUpgradeData } from "../index";

import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
    Application,
    Guard,
    Interceptor,
    Module,
    Query,
    ValidationFailed,
    WebSocketCloseCode,
    WebSocketCloseReason,
    WebSocketConnection,
    WebSocketError,
    WebSocketEvent,
    WebSocketMessage,
    WebSocketServer,
    WebSocket as WebSocketGateway
} from "../index";
import { muteConsole, startApp } from "./helpers";

type TConnection = ServerWebSocket<TWebSocketUpgradeData<{ name?: string }>>;

const events: unknown[] = [];

const validator: ICustomValidator<unknown, string> = {
    validate: (data, schema) => (data === schema ? data : new ValidationFailed("mismatch"))
};

@Guard()
class QueryGuard implements IGuard {
    enforce(@Query() query: Record<string, string>) {
        return query["token"] === "forbidden" ? "FORBIDDEN" : query["token"] !== "none";
    }
}

@Interceptor()
class RecordInterceptor {
    open() {
        events.push("interceptor:open");
    }

    close() {
        events.push("interceptor:close");
    }
}

@WebSocketGateway({ prefix: "chat" })
class ChatSocket {
    private readonly greeting = "hello";

    upgrade(@Query() query: Record<string, string>) {
        if (query["crash"]) {
            throw new Error("upgrade crash");
        }

        return { name: query["name"] };
    }

    @WebSocketEvent("open")
    onOpen(@WebSocketConnection() connection: TConnection) {
        connection.send(`${this.greeting} ${connection.data.data.name}`);
    }

    @WebSocketEvent("message")
    async onMessage(
        @WebSocketConnection() connection: TConnection,
        @WebSocketMessage() message: string,
        @WebSocketServer() server: { port: number }
    ) {
        if (message === "crash") {
            throw new Error("message crash");
        }

        connection.send(`${message}:${server.port > 0}`);
    }

    @WebSocketEvent("close")
    onClose(@WebSocketCloseCode() code: number, @WebSocketCloseReason() reason: string) {
        events.push([code, reason]);
    }

    @WebSocketEvent("error")
    onError(@WebSocketError() error: Error, @WebSocketConnection() connection: TConnection) {
        connection.send(`error:${error.message}`);
    }
}

@WebSocketGateway({ prefix: "strict" })
class StrictSocket {
    @WebSocketEvent("message")
    onMessage(
        @WebSocketConnection() connection: TConnection,
        @WebSocketMessage("valid") message: string
    ) {
        connection.send(message);
    }
}

@Module({
    prefix: "ws",
    webSockets: [ChatSocket, StrictSocket],
    guards: [QueryGuard],
    interceptors: [RecordInterceptor]
})
class SocketModule {}

const connect = async (url: string) => {
    const socket = new WebSocket(url);
    const messages: string[] = [];
    const waiters: Array<(message: string) => void> = [];

    socket.onmessage = ({ data }) => {
        const waiter = waiters.shift();

        waiter ? waiter(data) : messages.push(data);
    };

    await new Promise<void>((resolve, reject) => {
        socket.onopen = () => resolve();
        socket.onerror = () => reject(new Error("Can not connect."));
    });

    return {
        socket,
        next: async () =>
            messages.shift() ?? (await new Promise<string>((resolve) => waiters.push(resolve)))
    };
};

describe("webSocket application", () => {
    let app: Awaited<ReturnType<typeof startApp>>;

    const upgrade = (path: string) =>
        fetch(`${app.url}${path}`, {
            headers: {
                connection: "Upgrade",
                upgrade: "websocket",
                "sec-websocket-version": "13",
                "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ=="
            }
        });

    beforeAll(async () => {
        app = await startApp(SocketModule, {}, validator);
    });

    afterAll(() => app.stop());

    beforeEach(() => {
        events.length = 0;
    });

    test("upgrades, exchanges messages and closes", async () => {
        const { socket, next } = await connect(`${app.webSocketUrl}/ws/chat?name=bool`);

        expect(await next()).toBe("hello bool");
        expect(events).toEqual(["interceptor:open", "interceptor:close"]);

        socket.send("ping");

        expect(await next()).toBe("ping:true");

        events.length = 0;
        socket.close(4001, "bye");

        while (events.length === 0) {
            await Bun.sleep(5);
        }

        expect(events).toEqual([[4001, "bye"]]);
    });

    test("standardizes the connection path", async () => {
        const { socket, next } = await connect(`${app.webSocketUrl}/ws//chat/?name=slash`);

        expect(await next()).toBe("hello slash");
        socket.close();
    });

    test("sends handler errors to the error event with every argument", async () => {
        const { socket, next } = await connect(`${app.webSocketUrl}/ws/chat?name=bool`);

        await next();
        socket.send("crash");

        expect(await next()).toBe("error:message crash");

        socket.send("alive");

        expect(await next()).toBe("alive:true");
        socket.close();
    });

    test("keeps the connection when a message is invalid", async () => {
        const calls = await muteConsole("error", async () => {
            const { socket, next } = await connect(`${app.webSocketUrl}/ws/strict`);

            socket.send("invalid");
            socket.send("valid");

            expect(await next()).toBe("valid");
            socket.close();
        });

        expect(calls).toHaveLength(1);
        expect(calls[0]?.[0]).toMatchObject({ httpCode: 400, data: "mismatch" });
    });

    test("enforces guards before upgrading", async () => {
        expect((await upgrade("/ws/chat?token=none")).status).toBe(401);
        expect((await upgrade("/ws/chat?token=forbidden")).status).toBe(403);
        expect(events).toEqual([]);
    });

    test("responds 404 for unknown paths and 500 for failed upgrades", async () => {
        expect((await upgrade("/ws/unknown")).status).toBe(404);

        await muteConsole("error", async () => {
            expect((await upgrade("/ws/chat?crash=1")).status).toBe(500);
        });

        expect(events).toEqual(["interceptor:open", "interceptor:close"]);
    });
});

describe("webSocket origin", () => {
    const status = async (
        app: Awaited<ReturnType<typeof startApp>>,
        origin: string | undefined
    ) => {
        const { host } = new URL(app.url);
        const socket = new WebSocket(`${app.webSocketUrl}/ws/chat`, {
            headers: !origin ? {} : { origin: origin.replace("<host>", host) }
        } as unknown as string[]);

        return await new Promise<string>((resolve) => {
            socket.onopen = () => {
                socket.close();
                resolve("open");
            };
            socket.onerror = () => resolve("rejected");
        });
    };

    test.each([
        ["https://good.test", "open"],
        ["http://<host>", "open"],
        ["https://<host>", "open"],
        [undefined, "open"],
        ["https://evil.test", "rejected"],
        ["https://good.test.evil.test", "rejected"],
        ["https://<host>.evil.test", "rejected"],
        ["null", "rejected"]
    ])("%s is %s when origins are restricted", async (origin, expected) => {
        const app = await startApp(SocketModule, { cors: { origins: ["https://good.test"] } });

        try {
            expect(await status(app, origin)).toBe(expected);
        } finally {
            app.stop();
        }
    });

    test("every origin is allowed by default", async () => {
        const app = await startApp(SocketModule);

        try {
            expect(await status(app, "https://evil.test")).toBe("open");
        } finally {
            app.stop();
        }
    });
});

describe("webSocket instances", () => {
    test("each application uses its own instance", async () => {
        let count = 0;

        @WebSocketGateway({ prefix: "count" })
        class CountSocket {
            private readonly id = ++count;

            @WebSocketEvent("open")
            onOpen(@WebSocketConnection() connection: TConnection) {
                connection.send(String(this.id));
            }
        }

        @Module({ webSockets: [CountSocket] })
        class CountModule {}

        const apps = [await startApp(CountModule), await startApp(CountModule)];

        try {
            for (const [index, { webSocketUrl }] of apps.entries()) {
                const { socket, next } = await connect(`${webSocketUrl}/count`);

                expect(await next()).toBe(String(index + 1));
                socket.close();
            }
        } finally {
            apps.forEach((app) => app.stop());
        }
    });
});

describe("webSocket prefix", () => {
    test.each([":room", "*", "(a|b)", "{a}?"])("rejects dynamic prefix %s", async (prefix) => {
        @WebSocketGateway({ prefix })
        class DynamicSocket {}

        @Module({ webSockets: [DynamicSocket] })
        class DynamicModule {}

        expect(Application.create(DynamicModule, { port: 0 })).rejects.toThrow(
            "webSocket only supports static path"
        );
    });
});
