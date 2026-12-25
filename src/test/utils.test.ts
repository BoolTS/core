import { describe, expect, test } from "bun:test";
import { HttpClientError, HttpServerError, httpMethodsStandardization, jsonErrorInfer } from "../http";
import { ansiText, hasCallSignature, inferStatusText, isWebSocketUpgrade } from "../utils";

describe("inferStatusText", () => {
    test("resolves known codes and falls back on unknown codes", () => {
        expect(inferStatusText(200)).toBe("OK");
        expect(inferStatusText(404).toLowerCase()).toBe("not found");
        expect(inferStatusText(999)).toBe("Unknown error");
    });
});

describe("hasCallSignature", () => {
    test("accepts functions, rejects classes and other values", () => {
        expect(hasCallSignature(() => 1)).toBe(true);
        expect(hasCallSignature(function () {})).toBe(true);
        expect(hasCallSignature(class {})).toBe(false);
        expect(hasCallSignature({})).toBe(false);
        expect(hasCallSignature(undefined)).toBe(false);
    });
});

describe("isWebSocketUpgrade", () => {
    const request = (method: string, headers: Record<string, string>) =>
        ({ method, headers: new Headers(headers) }) as Request;

    test("detects upgrade headers without case sensitivity", () => {
        expect(
            isWebSocketUpgrade(
                request("GET", { upgrade: "WebSocket", connection: "keep-alive, Upgrade" })
            )
        ).toBe(true);
    });

    test("rejects other requests", () => {
        const headers = { upgrade: "websocket", connection: "upgrade" };

        expect(isWebSocketUpgrade(request("POST", headers))).toBe(false);
        expect(isWebSocketUpgrade(request("GET", { upgrade: "websocket" }))).toBe(false);
        expect(isWebSocketUpgrade(request("GET", { ...headers, upgrade: "h2c" }))).toBe(false);
        expect(isWebSocketUpgrade(request("GET", {}))).toBe(false);
    });
});

describe("ansiText", () => {
    test("uses basic codes without a terminal, unless NO_COLOR is set", () => {
        const { NO_COLOR, TERM } = process.env;

        try {
            delete process.env["NO_COLOR"];
            delete process.env["TERM"];

            expect(ansiText("a", "red")).toBe("\x1b[31ma\x1b[39m");

            process.env["NO_COLOR"] = "1";

            expect(ansiText("a", "red")).toBe("a");
        } finally {
            Object.assign(process.env, { TERM: TERM ?? "", NO_COLOR: NO_COLOR ?? "" });
        }
    });
});

describe("http errors", () => {
    test("uses the status text when the message is blank and trims messages", () => {
        expect(new HttpClientError({ httpCode: 404, message: "  " }).message).toBe(
            inferStatusText(404)
        );
        expect(new HttpServerError({ httpCode: 500, message: " down " }).message).toBe("down");
    });

    test("standardizes http methods", () => {
        expect(httpMethodsStandardization("GET")).toBe(true);
        expect(httpMethodsStandardization("get")).toBe(false);
        expect(httpMethodsStandardization("PROPFIND")).toBe(false);
    });

    test("infers a response from http errors", async () => {
        const response = jsonErrorInfer(
            new HttpClientError({ httpCode: 409, message: "Taken", data: { id: 1 } })
        );

        expect(response.status).toBe(409);
        expect(response.headers.get("content-type")).toBe("application/json");
        expect(await response.json()).toMatchObject({
            httpCode: 409,
            message: "Taken",
            data: { id: 1 }
        });
    });

    test.each([
        [new TypeError("bad"), { message: "bad", code: "TypeError" }],
        ["text", { message: "text" }],
        [12, { code: 12 }],
        [{ a: 1 }, { a: 1 }]
    ])("infers a 500 response from %p", async (error, body) => {
        const response = jsonErrorInfer(error);

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual(body);
    });
});
