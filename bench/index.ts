import { barplot, bench, do_not_optimize, run, summary } from "mitata";
import { Context as BaselineContext } from "../node_modules/core-baseline/src/entities/context";
import {
    HttpRouter as BaselineRouter,
    HttpRouterGroup as BaselineRouterGroup
} from "../node_modules/core-baseline/src/entities";
import { HttpRouter, HttpRouterGroup } from "../src/entities";
import { Context } from "../src/entities/context";

const ROUTES_PER_ROUTER = 10;

const versions = [
    { name: "2.4.3", Router: BaselineRouter, Group: BaselineRouterGroup, Context: BaselineContext },
    { name: "current", Router: HttpRouter, Group: HttpRouterGroup, Context: Context }
];

/**
 * Reverse the order to detect results which depend on which version runs first
 */
if (process.argv.includes("--reverse")) {
    versions.reverse();
}

const model = Object.freeze({
    class: class {},
    funcName: "handler",
    func: () => undefined,
    argumentsMetadata: {}
});

const createGroup = (
    { Router, Group }: (typeof versions)[number],
    routes: number,
    prefix: (index: number) => string
) => {
    const group = new Group();

    for (let i = 0; i < routes / ROUTES_PER_ROUTER; i++) {
        const router = new Router({ alias: prefix(i) });

        for (let j = 0; j < ROUTES_PER_ROUTER; j++) {
            router.route({ alias: `/action${j}/:id` }).get({ model });
        }

        group.add(router as never);
    }

    return group;
};

const compare = (
    name: string,
    create: (version: (typeof versions)[number]) => () => unknown
) =>
    barplot(() =>
        summary(() => {
            for (const version of versions) {
                const execute = create(version);

                bench(`${name} [${version.name}]`, () => do_not_optimize(execute()));
            }
        })
    );

const compareFind = (
    name: string,
    routes: number,
    pathname: string,
    isFound: boolean,
    prefix = (index: number) => `/api/resource${index}`
) =>
    compare(`find ${name}, ${routes} routes`, (version) => {
        const group = createGroup(version, routes, prefix);
        const execute = () => group.find({ pathname, method: "GET" });

        if (!!execute() !== isFound) {
            throw Error(`Unexpected result of [${name}] on ${version.name}.`);
        }

        return execute;
    });

for (const routes of [10, 100, 1000]) {
    const last = routes / ROUTES_PER_ROUTER - 1;

    compareFind("first", routes, "/api/resource0/action0/1", true);
    compareFind("last", routes, `/api/resource${last}/action9/1`, true);
    compareFind("missing", routes, "/unknown/path", false);
}

compareFind(
    "last with dynamic prefix",
    100,
    "/tenant/resource9/action9/1",
    true,
    (index) => `/:tenant/resource${index}`
);

const key = Symbol("key");

compare("Context get, context options", ({ Context }) => {
    const context = new Context().setOptions({ isStatic: true }).set(key, 1);

    return () => context.get(key);
});

compare("Context get, call options", ({ Context }) => {
    const context = new Context().setOptions({ isStatic: true }).set(key, 1, { isStatic: false });
    const options = { isStatic: false };

    return () => context.get(key, options);
});

compare("Context set", ({ Context }) => {
    const context = new Context().setOptions({ isStatic: false });

    return () => context.set(key, 1);
});

await run();
