import type { TConstructor } from "../utils";

import { middlewareKey } from "../constants/keys";
import { defineMetadata } from "../utils/metadata";

export type TMiddlewareMetadata = undefined;

export const Middleware =
    <T extends TConstructor>() =>
    (target: T) => {
        const metadata: TMiddlewareMetadata = undefined;

        defineMetadata(middlewareKey, metadata, target);
    };

export default Middleware;
