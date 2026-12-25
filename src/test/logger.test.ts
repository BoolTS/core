import { describe, expect, test } from "bun:test";
import { Logger } from "../index";
import { muteConsole } from "./helpers";

describe("Logger", () => {
    test.each([
        ["log", "info", "    LOG", "32"],
        ["warn", "warn", "   WARN", "33"],
        ["error", "error", "  ERROR", "31"],
        ["debug", "debug", "  DEBUG", "35"]
    ] as const)("%s writes a colored line to console.%s", async (level, method, name, code) => {
        const calls = await muteConsole(method, () => new Logger("Main")[level]("hello", 1));

        expect(calls).toHaveLength(1);
        expect(calls[0]?.[0]).toStartWith(`\x1b[${code}m[Bool] ${process.pid}  -\x1b[39m `);
        expect(calls[0]?.[0]).toEndWith(
            ` \x1b[${code}m${name}\x1b[39m \x1b[33m[Main]\x1b[39m \x1b[${code}mhello\x1b[39m`
        );
        expect(calls[0]?.[1]).toBe(1);
    });

    test("writes errors with their stack and other values as they are", async () => {
        const error = new Error("broken");
        const value = { id: 1n };
        const calls = await muteConsole("error", () => {
            new Logger().error(error);
            new Logger().error(value);
        });

        expect(Bun.stripANSI(String(calls[0]?.[0]))).toEndWith("ERROR broken");
        expect(calls[0]?.[1]).toBe(error);
        expect(calls[1]?.[1]).toBe(value);
    });
});
