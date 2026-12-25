<div align="center">

# ⚡ BoolTS Core

**A decorator-based TypeScript framework for building HTTP and WebSocket servers on [Bun](https://bun.sh).**

[![npm version](https://img.shields.io/npm/v/@bool-ts/core?color=f472b6&label=npm)](https://www.npmjs.com/package/@bool-ts/core)
[![npm downloads](https://img.shields.io/npm/dm/@bool-ts/core?color=60a5fa)](https://www.npmjs.com/package/@bool-ts/core)
[![license](https://img.shields.io/npm/l/@bool-ts/core?color=34d399)](https://github.com/BoolTS/core/blob/main/LICENSE)
[![runtime](https://img.shields.io/badge/runtime-Bun-fbf0df?logo=bun&logoColor=white)](https://bun.sh)

[Documentation](https://www.booljs.com) · [Quick start](#-quick-start) · [Benchmarks](#-benchmarks) · [Issues](https://github.com/BoolTS/core/issues)

</div>

## 🚀 Highlights of v2.6.x

| Up to 1,500× | Up to 350× | Up to 7.6× |
| :---: | :---: | :---: |
| faster **404 lookup**<br>with 1,000 routes | faster **last-route lookup**<br>with 1,000 routes | faster **context reads** |

<sub>Router and context micro-benchmarks against v2.4.3, not whole-request throughput. See [Benchmarks](#-benchmarks).</sub>

## ✨ Features

- 🎯 **Decorators** for controllers, routes, arguments, and dependency injection
- 🧩 **Modules and containers** with prefixes, async config, and loaders
- 🛡️ **Request pipeline** of middlewares, guards, and interceptors
- 🔌 **WebSocket gateways** that share guards and interceptors with HTTP
- ✅ **Bring your own validator**, such as Zod
- 📁 **Static files**, CORS, and request logs built in

## 📦 Installation

```bash
bun add @bool-ts/core
```

BoolTS runs on Bun; v2.6.x is tested with Bun 1.5. Enable legacy decorators in `tsconfig.json`:

```json
{
    "compilerOptions": {
        "experimentalDecorators": true
    }
}
```

## 🏁 Quick start

```typescript
// index.ts
import { Application, Controller, Get, Module, Param } from "@bool-ts/core";

@Controller("hello")
class HelloController {
    @Get()
    index() {
        return "Hello, world!";
    }

    @Get(":name")
    greet(@Param("name") name: string) {
        return `Hello, ${name}!`;
    }
}

@Module({
    controllers: [HelloController]
})
class AppModule {}

const app = await Application.create(AppModule, { port: 3000 });

await app.listen();
```

```bash
bun run index.ts

curl http://localhost:3000/hello/bool
# Hello, bool!
```

## 📊 Benchmarks

v2.6.x compared with v2.4.3. Lower time is better.

**Find the last of 1,000 routes: 350× faster**

```text
v2.4.3  ████████████████████████████████████████  513.82 µs
v2.6.x  ▏                                           1.44 µs
```

**Reject an unknown path with 1,000 routes: 1,500× faster**

```text
v2.4.3  ████████████████████████████████████████  474.32 µs
v2.6.x  ▏                                           0.31 µs
```

**Find the last of 100 routes: 35× faster**

```text
v2.4.3  ████████████████████████████████████████   51.62 µs
v2.6.x  █                                           1.44 µs
```

### Full results

| Benchmark | Routes | v2.4.3 | v2.6.x | Change |
| :--- | ---: | ---: | ---: | :--- |
| First route | 10 | 1.67 µs | 1.42 µs | 🟢 1.1× faster |
| First route | 100 | 1.71 µs | 1.46 µs | 🟢 1.1× faster |
| First route | 1,000 | 1.67 µs | 1.43 µs | 🟢 1.1× faster |
| Last route | 10 | 6.32 µs | 1.45 µs | 🟢 4.3× faster |
| Last route | 100 | 51.62 µs | 1.44 µs | 🟢 **35× faster** |
| Last route | 1,000 | 513.82 µs | 1.44 µs | 🟢 **350× faster** |
| Unknown path | 10 | 4.79 µs | 159.86 ns | 🟢 **29× faster** |
| Unknown path | 100 | 47.27 µs | 160.62 ns | 🟢 **290× faster** |
| Unknown path | 1,000 | 474.32 µs | 307.54 ns | 🟢 **1,500× faster** |
| Last route, dynamic prefix | 100 | 53.28 µs | 1.49 µs | 🟢 **35× faster** |
| Context read, context options | – | 15.01 ns | 4.06 ns | 🟢 3.7× faster |
| Context read, call options | – | 32.61 ns | 4.29 ns | 🟢 7.6× faster |
| Context write | – | 19.89 ns | 10.96 ns | 🟢 1.8× faster |

**Why it is faster:** routes are kept in a tree of path segments, so a lookup only tests the few routes which can match, and its time barely grows with the number of routes. `URLPattern` still matches the path and reads its parameters.

<details>
<summary><b>How these were measured</b></summary>

<br>

- Apple M2 Pro, 16 GB RAM, Bun 1.5.0, [mitata](https://github.com/evanwashere/mitata), average time per iteration.
- 10 routes per controller, each ending in a dynamic `:id` parameter.
- The suite ran twice, with the version order swapped. Each row shows the run with the smaller gain for v2.6.x, and ratios are rounded down.
- These numbers cover route lookup and context access only. Network, body parsing, and your handlers are not included.

Run them yourself from a clone of the [repository](https://github.com/BoolTS/core):

```bash
bun install
bun run bench
bun run bench --reverse
```

</details>

## 🧭 Guide

### Arguments and JSON responses

Responses are `text/plain` by default. Set `Content-Type` to return JSON:

```typescript
import { Controller, Get, Param, Query, ResponseHeaders } from "@bool-ts/core";

@Controller("users")
export class UserController {
    @Get(":id")
    detail(
        @Param("id") id: string,
        @Query() query: Record<string, unknown>,
        @ResponseHeaders() headers: Headers
    ) {
        headers.set("Content-Type", "application/json");

        return { id, query };
    }
}
```

| Kind | Decorators |
| :--- | :--- |
| Routes | `@Get` `@Post` `@Put` `@Patch` `@Delete` `@Options` |
| Input | `@Param` `@Params` `@Query` `@RequestBody` `@RequestHeader` `@RequestHeaders` |
| Raw access | `@Request` `@ResponseHeaders` `@Context` `@RouteModel` `@HttpServer` |
| Structure | `@Module` `@Container` `@Controller` `@Injectable` `@Inject` |
| Pipeline | `@Middleware` `@Guard` `@Interceptor` |
| WebSocket | `@WebSocket` `@WebSocketEvent` `@WebSocketConnection` `@WebSocketMessage` `@WebSocketServer` `@WebSocketCloseCode` `@WebSocketCloseReason` `@WebSocketError` |

### Validation

Pass a schema to an argument decorator and register a validator. Without a validator, schemas are ignored. This example uses Zod (`bun add zod`):

```typescript
import type { ICustomValidator } from "@bool-ts/core";

import { Application, Controller, Module, Post, RequestBody, ValidationFailed } from "@bool-ts/core";
import { z } from "zod";

const userSchema = z.object({
    name: z.string().trim().min(1),
    age: z.number().positive()
});

@Controller("users")
class UserController {
    @Post()
    create(@RequestBody(userSchema) user: z.infer<typeof userSchema>) {
        return `Created ${user.name}`;
    }
}

@Module({ controllers: [UserController] })
class UserModule {}

const validator: ICustomValidator<unknown, z.ZodType> = {
    async validate(data, schema) {
        const result = await schema.safeParseAsync(data);

        return result.success ? result.data : new ValidationFailed(result.error.issues);
    }
};

const app = await Application.create(UserModule, { port: 3000 });

app.useValidator(validator);

await app.listen();
```

Invalid input gets a `400` response with the validation issues in `data`.

A schema can also be a function which receives the context and returns the schema. A class is given to the validator as it is.

### Dependency injection

```typescript
import { Controller, Get, Inject, Injectable, Module } from "@bool-ts/core";

@Injectable()
class ClockService {
    now() {
        return new Date().toISOString();
    }
}

@Controller("clock")
class ClockController {
    constructor(@Inject(ClockService) private readonly clock: ClockService) {}

    @Get()
    now() {
        return this.clock.now();
    }
}

@Module({
    dependencies: [ClockService],
    controllers: [ClockController]
})
export class ClockModule {}
```

### Request pipeline

```text
middleware.start → guard.enforce → interceptor.open → controller
                                                          ↓
                      response ← middleware.end ← interceptor.close
```

When a step fails, `interceptor.close` (if the interceptors were opened) and `middleware.end` still run, so they are a safe place to release resources.

A guard returns `true` to continue, `false` or `"UNAUTHORIZATION"` for `401`, or `"FORBIDDEN"` for `403`.

```typescript
import type { IGuard, IInterceptor } from "@bool-ts/core";

import { Controller, Get, Guard, Interceptor, Module, RequestHeader } from "@bool-ts/core";

@Guard()
class TokenGuard implements IGuard {
    enforce(@RequestHeader("authorization") token?: string) {
        return token === "Bearer secret";
    }
}

@Interceptor()
class LogInterceptor implements IInterceptor {
    open() {
        console.log("before the controller");
    }

    close() {
        console.log("after the controller");
    }
}

@Controller("private")
class PrivateController {
    @Get()
    index() {
        return "Welcome back!";
    }
}

@Module({
    guards: [TokenGuard],
    interceptors: [LogInterceptor],
    controllers: [PrivateController]
})
export class PrivateModule {}
```

### Custom decorators

Create your own decorators to describe controllers and actions, then read them in a guard, interceptor or middleware. No metadata package is needed:

```typescript
import type { IGuard, THttpRouteModel } from "@bool-ts/core";

import { Controller, createDecorator, Get, Guard, RequestHeader, RouteModel } from "@bool-ts/core";

const Roles = createDecorator((...roles: Array<"admin" | "member">) => roles);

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
        return "Members only";
    }

    @Roles("admin")
    @Get("reports")
    reports() {
        return "Admins only";
    }
}
```

| Function | Decorates |
| :--- | :--- |
| `createDecorator` | Classes and methods. The value of the method takes priority over the value of the class |
| `createClassDecorator` | Classes only |
| `createMethodDecorator` | Methods only |

Each decorator has `get(route)`, which returns the value or `undefined`, and `has(route)`. Without a function, the value is `true`: `const Public = createDecorator()`.

> The global functions of `reflect-metadata`, such as `Reflect.defineMetadata`, are still loaded for existing applications. This will stop in v3, so prefer the functions above, or import `reflect-metadata` yourself.

### WebSocket

The value returned by `upgrade` is available as `connection.data.data`. Connect to this gateway at `ws://localhost:3000/chat?name=neo`:

```typescript
import type { TWebSocketUpgradeData } from "@bool-ts/core";
import type { ServerWebSocket } from "bun";

import {
    Module,
    Query,
    WebSocket,
    WebSocketConnection,
    WebSocketError,
    WebSocketEvent,
    WebSocketMessage
} from "@bool-ts/core";

type TConnection = ServerWebSocket<TWebSocketUpgradeData<{ name: string }>>;

@WebSocket({ prefix: "chat" })
class ChatGateway {
    upgrade(@Query() query: Record<string, string>) {
        return { name: query["name"] ?? "guest" };
    }

    @WebSocketEvent("message")
    onMessage(
        @WebSocketConnection() connection: TConnection,
        @WebSocketMessage() message: string
    ) {
        connection.send(`${connection.data.data.name}: ${message}`);
    }

    @WebSocketEvent("error")
    onError(@WebSocketError() error: Error) {
        console.error(error);
    }
}

@Module({ webSockets: [ChatGateway] })
export class ChatModule {}
```

### Logging

```typescript
import { Logger } from "@bool-ts/core";

const logger = new Logger("UserService");

logger.log("User created");
logger.warn("Slow query", { timeInMs: 420 });
logger.error(new Error("Can not connect"));
logger.debug("Cache miss");
```

```text
[Bool] 4021  - 12/25/2026, 5:50:19 PM     LOG [UserService] User created
```

Colors stay on when logs go to a pipe or a file, such as in Docker or PM2. Set `NO_COLOR=1` to turn them off.

### Application options

| Option | Description |
| :--- | :--- |
| `port` | Port to listen on. Required |
| `prefix` | Path prefix for every route |
| `config` | Config object, or a function that returns one |
| `cors` | `origins`, `methods`, `headers`, `credentials`. All origins are allowed by default. `origins` also applies to WebSocket upgrades from browsers |
| `static` | `path`, `headers`, `cacheTimeInSeconds` for static files. Every file in `path` is public, including hidden files, and is served before middlewares and guards |
| `log` | HTTP `methods` to log, with the status, time and client address of each request |
| `queryParser` | Options for [qs](https://github.com/ljharb/qs) |
| `idleTimeoutInSeconds` | Idle connection timeout |
| `pipelineStrategy` | `FIFO` (default) or `FILO` order for `middleware.end` and `interceptor.close` |
| `debug` | Print every request error to the console, and send the details of unexpected errors to the client. Do not use it in production |

## 🔄 Upgrading from v2.5

**Responses**

- ⚠️ `0`, `false` and `""` returned by a controller are now sent to the client. Only `null` and `undefined` give `204`.
- ⚠️ Unexpected errors give a generic `500` response, and their details go to the console. Turn on `debug` to send them to the client. `HttpClientError` and `HttpServerError` are sent as before.
- Malformed bodies give `400` instead of `500`.

**Request pipeline**

- ⚠️ `interceptor.close` and `middleware.end` now run when a request fails too.
- ⚠️ Schemas written as a `function` or a class are no longer skipped. A class is given to your validator as it is.

**WebSocket**

- ⚠️ When `cors.origins` is set, browsers on other origins get `403`. Pages on the same host and clients without an `Origin` header are allowed.

**Logs**

- The format of log lines has changed, and every request line shows its status. Use the new `Logger` to write lines with the same format.

## 🔄 Upgrading from v2.4.3

**Static files**

- Files are passed to Bun as file responses instead of being read into memory first.
- `cacheTimeInSeconds` now sets `Cache-Control: public, max-age=…`. A `Cache-Control` value in `static.headers` takes priority.

**WebSocket**

- ⚠️ Guards and interceptors registered on modules and containers now apply to WebSocket upgrades. Check that your clients pass them.
- ⚠️ Dynamic gateway paths, such as `/:room`, now throw at startup. Use a query parameter instead.
- Errors thrown in event handlers go to the gateway's `error` event, or to the console if there is none.
- Unknown WebSocket paths return `404` instead of `500`.

## 🛠️ Development

```bash
bun install
bun run test     # type check and tests
bun run bench    # benchmarks against v2.4.3
bun run build
```

Contributions are welcome. Open an [issue](https://github.com/BoolTS/core/issues) or a pull request.

## 📄 License

[MIT](https://github.com/BoolTS/core/blob/main/LICENSE) © [Trần Đức Tâm (Neo)](https://github.com/tamneo)
