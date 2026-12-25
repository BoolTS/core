import { describe, expect, test } from "bun:test";
import { Context } from "../entities/context";

const key = Symbol("key");

describe("Context", () => {
    test("separates static and dynamic collections", () => {
        const context = new Context();

        context.set(key, "dynamic").set(key, "static", { isStatic: true });

        expect(context.get<string>(key)).toBe("dynamic");
        expect(context.get<string>(key, { isStatic: true })).toBe("static");
    });

    test("overwrites dynamic values but not static values", () => {
        const context = new Context().set(key, 1).set(key, 2);

        expect(context.get<number>(key)).toBe(2);

        context.set(key, 1, { isStatic: true });

        expect(() => context.set(key, 2, { isStatic: true })).toThrow("already exists");
        expect(() =>
            context.set(key, 2, { isStatic: true, isPassthrough: true })
        ).not.toThrow();
        expect(context.get<number>(key, { isStatic: true })).toBe(1);
    });

    test("call options take precedence over context options", () => {
        const context = new Context().setOptions({ isStatic: true }).set(key, "static");

        expect(context.has(key)).toBe(true);
        expect(context.has(key, {})).toBe(true);
        expect(context.has(key, { isStatic: false })).toBe(false);
        expect(context.has(key, { isStatic: undefined })).toBe(false);
    });

    test("copies entries of other contexts, first static value wins", () => {
        const first = new Context().set(key, "a").set(key, "a", { isStatic: true });
        const second = new Context().set(key, "b").set(key, "b", { isStatic: true });
        const merged = new Context(first, second);

        expect(merged.get<string>(key)).toBe("b");
        expect(merged.get<string>(key, { isStatic: true })).toBe("a");
    });
});
