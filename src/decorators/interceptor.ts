import type { TConstructor } from "../utils";

import { interceptorKey } from "../constants/keys";
import { defineMetadata } from "../utils/metadata";

export type TInterceptorMetadata = undefined;

export const Interceptor =
    <T extends TConstructor>() =>
    (target: T) => {
        const metadata: TInterceptorMetadata = undefined;

        defineMetadata(interceptorKey, metadata, target);
    };

export default Interceptor;
