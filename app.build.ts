import type { BuildConfig } from "bun";

import { build } from "bun";
import { rm } from "node:fs/promises";

(async () => {
    await rm("./dist", { recursive: true, force: true });

    const commonConfig: BuildConfig = {
        entrypoints: ["./src/index.ts"],
        root: "./src",
        outdir: "./dist",
        publicPath: "./src/",
        sourcemap: "external",
        packages: "bundle",
        minify: true
    };

    await Promise.all([
        build({
            ...commonConfig,
            target: "node",
            format: "cjs",
            naming: "[name].cjs"
        }),
        build({
            ...commonConfig,
            target: "bun",
            format: "esm",
            naming: "[name].mjs"
        })
    ]);
})();
