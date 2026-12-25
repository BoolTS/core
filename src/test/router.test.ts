import type { TWebSocketEventHandlerMetadata } from "../decorators";

import { describe, expect, test } from "bun:test";
import {
    HttpRoute,
    HttpRouter,
    HttpRouterGroup,
    WebSocketRoute,
    WebSocketRouter,
    WebSocketRouterGroup
} from "../index";

const model = (name: string) =>
    Object.freeze({ class: class {}, funcName: name, func: () => name, argumentsMetadata: {} });

const createGroup = (...definitions: Array<[prefix: string, ...paths: string[]]>) =>
    new HttpRouterGroup().add(
        ...definitions.map(([prefix, ...paths]) => {
            const router = new HttpRouter({ alias: prefix });

            for (const path of paths) {
                router.route({ alias: path }).get({ model: model(`${prefix}|${path}`) });
            }

            return router;
        })
    );

const find = (group: HttpRouterGroup, pathname: string) => {
    const result = group.find({ pathname, method: "GET" });

    return result && { name: result.model.funcName, parameters: { ...result.parameters } };
};

describe("HttpRoute", () => {
    test("standardizes slashes", () => {
        const route = new HttpRoute({ alias: "//users///:id/" });

        expect(route.alias).toBe("users/:id");
        expect(route.test({ pathname: "/users//1/" })).toBe(true);
        expect(route.test({ pathname: "/users" })).toBe(false);
    });

    test("extracts parameters for registered methods only", () => {
        const route = new HttpRoute({ alias: "/users/:id" }).get({ model: model("get") });

        expect(route.exec({ pathname: "/users/7", method: "GET" })?.parameters["id"]).toBe("7");
        expect(route.exec({ pathname: "/users/7", method: "POST" })).toBeNull();
        expect(route.exec({ pathname: "/posts/7", method: "GET" })).toBeNull();
    });

    test("supports regular expression parameters", () => {
        const route = new HttpRoute({ alias: "/users/:id(\\d+)" });

        expect(route.test({ pathname: "/users/12" })).toBe(true);
        expect(route.test({ pathname: "/users/abc" })).toBe(false);
    });

    test("keeps the first model of a method", () => {
        const route = new HttpRoute({ alias: "/" })
            .get({ model: model("first") })
            .get({ model: model("second") });

        expect(route.exec({ pathname: "/", method: "GET" })?.model.funcName).toBe("first");
    });

    test.each([
        ["get", "GET"],
        ["post", "POST"],
        ["put", "PUT"],
        ["delete", "DELETE"],
        ["connect", "CONNECT"],
        ["options", "OPTIONS"],
        ["trace", "TRACE"],
        ["patch", "PATCH"]
    ] as const)("%s returns the route and keeps the first model", (name, method) => {
        const route = new HttpRoute({ alias: "/" });

        expect(route[name]({ model: model("first") })).toBe(route);
        expect(route[name]({ model: model("second") })).toBe(route);
        expect(route.exec({ pathname: "/", method })?.model.funcName).toBe("first");
    });
});

describe("HttpRouter", () => {
    test("reuses a route with an equivalent alias", () => {
        const router = new HttpRouter({ alias: "/users/" });

        expect(router.route({ alias: "/:id" })).toBe(router.route({ alias: "//:id/" }));
        expect(router.routes.size).toBe(1);
    });
});

describe("HttpRouterGroup", () => {
    test("matches static prefixes on segment boundaries", () => {
        const group = createGroup(["/user", "/", "/:id"], ["/users", "/", "/:id"]);

        expect(find(group, "/user")?.name).toBe("/user|/");
        expect(find(group, "/users")?.name).toBe("/users|/");
        expect(find(group, "/users/1")).toEqual({ name: "/users|/:id", parameters: { id: "1" } });
        expect(find(group, "/userss")).toBeNull();
    });

    test("matches duplicated and trailing slashes", () => {
        const group = createGroup(["/api/users", "/:id"]);

        expect(find(group, "//api//users/1/")?.parameters).toEqual({ id: "1" });
    });

    test("does not skip dynamic prefixes", () => {
        const group = createGroup(
            ["/shops/:shopId/items", "/:id"],
            ["/:lang(en|vi)", "/home"],
            ["/v1.0", "/ping"]
        );

        expect(find(group, "/shops/3/items/4")?.parameters).toEqual({ shopId: "3", id: "4" });
        expect(find(group, "/vi/home")?.parameters).toEqual({ lang: "vi" });
        expect(find(group, "/fr/home")).toBeNull();
        expect(find(group, "/v1.0/ping")?.name).toBe("/v1.0|/ping");
    });

    test("matches the root router and optional parameters", () => {
        const group = createGroup(["/users", "/:id?"], ["/", "/", "/about"]);

        expect(find(group, "/")?.name).toBe("/|/");
        expect(find(group, "/about")?.name).toBe("/|/about");
        expect(find(group, "/users")?.name).toBe("/users|/:id?");
    });

    test("continues to later routers when the method does not match", () => {
        const first = new HttpRouter({ alias: "/users" });
        const second = new HttpRouter({ alias: "/" });

        first.route({ alias: "/:id" }).post({ model: model("post") });
        second.route({ alias: "/users/:id" }).get({ model: model("get") });

        expect(find(new HttpRouterGroup().add(first, second), "/users/1")?.name).toBe("get");
    });

    test("the first declared route wins, whatever its kind", () => {
        expect(find(createGroup(["/users", "/:id", "/me"]), "/users/me")?.name).toBe("/users|/:id");
        expect(find(createGroup(["/users", "/me", "/:id"]), "/users/me")?.name).toBe("/users|/me");
        expect(find(createGroup(["/", "/*"], ["/users", "/me"]), "/users/me")?.name).toBe("/|/*");
        expect(find(createGroup(["/users", "/me"], ["/", "/*"]), "/users/me")?.name).toBe(
            "/users|/me"
        );
    });

    test("tries other branches when the static branch fails", () => {
        const group = createGroup(["/a", "/b/c"], ["/:x", "/b/d", "/:y/:z(\\d+)"]);

        expect(find(group, "/a/b/d")).toEqual({ name: "/:x|/b/d", parameters: { x: "a" } });
        expect(find(group, "/a/b/1")?.parameters).toEqual({ x: "a", y: "b", z: "1" });
        expect(find(group, "/a/b/e")).toBeNull();
    });

    test("finds routes and methods added after the first request", () => {
        const router = new HttpRouter({ alias: "/users" });
        const group = new HttpRouterGroup().add(router);

        expect(find(group, "/users/1")).toBeNull();

        const route = router.route({ alias: "/:id" });

        expect(find(group, "/users/1")).toBeNull();

        route.get({ model: model("late") });

        expect(find(group, "/users/1")?.name).toBe("late");

        group.add(new HttpRouter({ alias: "/posts" }));

        expect(find(group, "/users/1")?.name).toBe("late");
    });

    test("finds the same route as testing every route in order", () => {
        let seed = 1;

        const random = (max: number) => {
            seed = (seed * 48271) % 2147483647;

            return seed % max;
        };
        const pick = <T>(values: Array<T>) => values[random(values.length)];
        const join = (values: Array<string>, max: number) =>
            `/${Array.from({ length: random(max + 1) }, () => pick(values)).join("/")}`;

        const aliases = ["a", "b", "v1.0", "a", "b", ":x", ":y", ":z(\\d+)", ":w?", "*"];
        const rareAliases = [...aliases, "(a|b)", "{a}?", "a-:u", ":t+", "..", "é", "%20", "a+b"];
        const segments = ["a", "b", "v1.0", "1", "a-1", "a+b", "%20", "é", "..", "%2e", "", " ", "|", "[1]", "^", "a|b", "a?", "a#b", "a\\b"];
        const methods = ["GET", "POST"] as const;

        let found = 0;

        for (let i = 0; i < 1500; i++) {
            const routers: Array<HttpRouter> = [];

            for (let j = 0; j <= random(5); j++) {
                const values = i % 2 ? aliases : rareAliases;
                const router = new HttpRouter({ alias: join(values, 2) });

                for (let k = 0; k <= random(4); k++) {
                    const alias = join(values, 2);

                    try {
                        const route = router.route({ alias });

                        route[pick(["get", "post"] as const)]({ model: model(`${j}|${k}`) });
                    } catch (error) {
                        expect(error).toBeInstanceOf(TypeError);
                    }
                }

                if (!routers.some(({ alias }) => alias === router.alias)) {
                    routers.push(router);
                }
            }

            const group = new HttpRouterGroup().add(...routers);
            const routes = routers.flatMap((router) => [...router.routes.values()]);

            for (let j = 0; j < 20; j++) {
                const target = { pathname: join(segments, 4), method: pick([...methods]) };
                const path = target.pathname.replace(/\/{2,}/g, "/").replace(/^\/|\/$/g, "");
                const expected = routers
                    .filter((router) => router.hasPrefixOf(path))
                    .flatMap((router) => [...router.routes.values()])
                    .map((route) => route.exec(target))
                    .find((result) => result !== null);
                const actual = group.find(target);

                expect([target, routes.map(({ alias }) => alias), actual?.model]).toEqual([
                    target,
                    routes.map(({ alias }) => alias),
                    expected?.model
                ]);
                expect({ ...actual?.parameters }).toEqual({ ...expected?.parameters });
                expected && found++;
            }
        }

        expect(found).toBeGreaterThan(5000);
    });
});

describe("WebSocketRouterGroup", () => {
    const createRouter = (alias: string, value: () => unknown) => {
        const router = new WebSocketRouter(alias);
        const metadata: TWebSocketEventHandlerMetadata = {
            methodName: "onOpen",
            descriptor: { value }
        };

        router.addRoutes(new WebSocketRoute({ eventName: "open", metadata }));

        return router;
    };

    test("generates standardized keys and binds the instance", () => {
        const router = createRouter("//chat/", function (this: unknown) {
            return this;
        });
        const group = new WebSocketRouterGroup("/ws/");
        const instance = {};

        router.bind(instance);
        group.addRouters(router);

        const map = group.execute();

        expect([...map.keys()]).toEqual(["/ws/chat:::open"]);
        expect(map.get("/ws/chat:::open")?.descriptor.value()).toBe(instance);
    });

    test("keeps the first router of an alias", () => {
        const group = new WebSocketRouterGroup();

        group.addRouters(
            createRouter("/chat", () => "first"),
            createRouter("chat/", () => "second")
        );

        expect(group.routers).toHaveLength(1);
        expect(group.execute().get("/chat:::open")?.descriptor.value()).toBe("first");
    });
});
