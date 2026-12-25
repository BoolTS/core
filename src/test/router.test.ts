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
