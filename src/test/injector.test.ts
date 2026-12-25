import { describe, expect, test } from "bun:test";
import { Inject, Injectable, Injector } from "../index";

@Injectable()
class Repository {}

@Injectable()
class Service {
    constructor(
        @Inject(Repository) public readonly repository: Repository,
        @Inject("name") public readonly name: string
    ) {}
}

const definition = Service as new (...args: unknown[]) => Service;

describe("Injector", () => {
    test("resolves nested dependencies as singletons", () => {
        const injector = new Injector();

        injector.set("name", "bool");

        const service = injector.get<Service>(definition);

        expect(service?.repository).toBeInstanceOf(Repository);
        expect(service?.name).toBe("bool");
        expect(injector.get<Service>(definition)).toBe(service);
        expect(injector.get<Repository>(Repository)).toBe(service?.repository);
    });

    test("inherits instances of parent injectors without leaking back", () => {
        const parent = new Injector();
        const repository = parent.get<Repository>(Repository);
        const child = new Injector(parent);

        child.set("own", 1);

        expect(child.get<Repository>(Repository)).toBe(repository);
        expect(parent.get("own")).toBeUndefined();
    });

    test("rejects undeclared classes and duplicated keys", () => {
        const injector = new Injector();

        injector.set("key", 1);

        expect(() => injector.set("key", 2)).toThrow("already exists");
        expect(() => injector.get(class Plain {})).toThrow("@Injectable()");
        expect(injector.get("missing")).toBeUndefined();
    });
});
