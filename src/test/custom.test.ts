import type { IGuard, THttpRouteModel } from "../index";

import { describe, expect, test } from "bun:test";
import {
    Controller,
    createClassDecorator,
    createDecorator,
    createMethodDecorator,
    Get,
    Guard,
    Keys,
    Module,
    RequestHeader,
    RouteModel
} from "../index";
import { startApp } from "./helpers";

const Roles = createDecorator((...roles: Array<"admin" | "member">) => roles);
const Public = createDecorator();

@Roles("member")
class Parent {
    @Roles("admin")
    admin() {}

    member() {}

    @Roles()
    static nobody() {}

    @Public()
    public() {}
}

class Child extends Parent {
    override admin() {}
}

describe("createDecorator", () => {
    test("reads the method first, then the class and its parents", () => {
        expect(Roles.get({ class: Parent, funcName: "admin" })).toEqual(["admin"]);
        expect(Roles.get({ class: Parent, funcName: "member" })).toEqual(["member"]);
        expect(Roles.get({ class: Parent, funcName: "nobody" })).toEqual([]);
        expect(Roles.get({ class: Child, funcName: "admin" })).toEqual(["member"]);
        expect(Roles.get(Parent)).toEqual(["member"]);
        expect(Roles.get(Child)).toEqual(["member"]);
    });

    test("stores true by default and keeps decorators apart", () => {
        expect(Public.get({ class: Parent, funcName: "public" })).toBe(true);
        expect(Public.get({ class: Parent, funcName: "admin" })).toBeUndefined();
        expect(Public.has(Parent)).toBe(false);
        expect(Public.has(undefined)).toBe(false);
        expect(Public.get(null)).toBeUndefined();
    });

    test("tells an undefined value from a missing one", () => {
        const Level = createDecorator((level?: number) => level);

        @Level(1)
        class Leveled {
            @Level()
            unset() {}
        }

        expect(Level.get({ class: Leveled, funcName: "unset" })).toBeUndefined();
        expect(Level.has({ class: Leveled, funcName: "unset" })).toBe(true);
    });

    test("rejects properties and parameters", () => {
        const decorate = Public() as (...args: Array<unknown>) => void;

        expect(() => decorate(Parent.prototype, "value")).toThrow("class or method");
        expect(() => decorate(Parent.prototype, "admin", 0)).toThrow("class or method");
        expect(() => decorate(Parent, undefined, 0)).toThrow("class or method");
    });
});

describe("createClassDecorator and createMethodDecorator", () => {
    const Tag = createClassDecorator((tag: string) => tag);
    const Status = createMethodDecorator((status: number) => status);

    @Tag("tagged")
    class Tagged {
        @Status(204)
        empty() {}
    }

    test("read their value from a route model", () => {
        expect(Tag.get({ class: Tagged, funcName: "empty" })).toBe("tagged");
        expect(Status.get({ class: Tagged, funcName: "empty" })).toBe(204);
        expect(Status.get(Tagged)).toBeUndefined();
    });

    test("reject the other kind", () => {
        const tag = Tag("a") as (...args: Array<unknown>) => void;
        const status = Status(1) as unknown as (...args: Array<unknown>) => void;
        const descriptor = Object.getOwnPropertyDescriptor(Tagged.prototype, "empty");

        expect(() => tag(Tagged.prototype, "empty", descriptor)).toThrow("on a class.");
        expect(() => status(Tagged)).toThrow("on a method.");
    });
});

describe("custom decorators in a guard", () => {
    @Guard()
    class RolesGuard implements IGuard {
        enforce(@RouteModel() route: THttpRouteModel, @RequestHeader("x-role") role?: string) {
            const roles = Roles.get(route);

            return !roles || roles.some((value) => value === role) || "FORBIDDEN";
        }
    }

    @Roles("member")
    @Controller("posts")
    class PostController {
        @Get()
        list() {
            return "list";
        }

        @Roles("admin")
        @Get("reports")
        reports() {
            return "reports";
        }
    }

    @Module({ controllers: [PostController], guards: [RolesGuard] })
    class PostModule {}

    test("protect each action", async () => {
        const app = await startApp(PostModule);
        const status = async (path: string, role: string) =>
            (await fetch(`${app.url}${path}`, { headers: { "x-role": role } })).status;

        try {
            expect(await status("/posts", "member")).toBe(200);
            expect(await status("/posts", "admin")).toBe(403);
            expect(await status("/posts/reports", "member")).toBe(403);
            expect(await status("/posts/reports", "admin")).toBe(200);
        } finally {
            app.stop();
        }
    });
});

test("applications written for v2 can still use the global Reflect functions", () => {
    @Controller("legacy")
    class LegacyController {}

    Reflect.defineMetadata("key", "value", LegacyController);

    expect(Reflect.getOwnMetadata("key", LegacyController)).toBe("value");
    expect(Reflect.hasOwnMetadata(Keys.controllerKey, LegacyController)).toBe(true);
});
