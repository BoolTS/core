import { describe, expect, test } from "bun:test";
import {
    Container,
    Controller,
    Get,
    Guard,
    Injectable,
    Interceptor,
    Keys,
    Middleware,
    Module,
    WebSocket,
    WebSocketEvent
} from "../index";
import { getMetadata, hasMetadata } from "../utils/metadata";

class Plain {}

@Module()
class EmptyModule {}

describe("class decorators", () => {
    test("Controller standardizes its prefix and collects routes", () => {
        @Controller("users")
        class UserController {
            @Get(":id")
            find() {}
        }

        expect(getMetadata(Keys.controllerKey, UserController)).toMatchObject({
            prefix: "/users",
            httpMetadata: [{ path: "/:id", httpMethod: "GET", methodName: "find" }]
        });
    });

    test("Guard ignores classes without enforce", () => {
        @Guard()
        class InvalidGuard {}

        expect(hasMetadata(Keys.guardKey, InvalidGuard)).toBe(false);
    });

    test("WebSocket standardizes its prefix and collects events", () => {
        @WebSocket({ prefix: "chat" })
        class ChatSocket {
            @WebSocketEvent("open")
            onOpen() {}
        }

        const metadata = getMetadata(Keys.webSocketKey, ChatSocket);

        expect(metadata.prefix).toBe("/chat");
        expect(Object.keys(metadata.events)).toEqual(["open"]);
    });

    test("method decorators reject non methods", () => {
        expect(() => Get()({}, "value", { value: 1 })).toThrow("only use for class method");
        expect(() => WebSocketEvent("open")({}, "value", { value: 1 })).toThrow(
            "only use for class's method"
        );
    });
});

describe("Module and Container validation", () => {
    test.each([
        "middlewares",
        "guards",
        "interceptors",
        "controllers",
        "dependencies",
        "webSockets"
    ] as const)("Module rejects invalid %s", (field) => {
        expect(() => Module({ [field]: [Plain] })(class {})).toThrow("Plain is not a");
    });

    test.each(["modules", "middlewares", "guards", "interceptors", "dependencies"] as const)(
        "Container rejects invalid %s",
        (field) => {
            expect(() => Container({ [field]: [Plain] })(class {})).toThrow(/Plain\]? is not a/);
        }
    );

    test("accepts valid members", () => {
        @Injectable()
        class Service {}

        @Middleware()
        class AnyMiddleware {}

        @Interceptor()
        class AnyInterceptor {}

        const members = {
            dependencies: [Service],
            middlewares: [AnyMiddleware],
            interceptors: [AnyInterceptor]
        };

        expect(() => Module(members)(class {})).not.toThrow();
        expect(() => Container({ ...members, modules: [EmptyModule] })(class {})).not.toThrow();
    });

    test("a class can not be both a module and a container", () => {
        expect(() => Container()(EmptyModule)).toThrow("Conflict detected");

        class Root {}

        Container()(Root);

        expect(() => Module()(Root)).toThrow("Conflict detected");
    });
});
