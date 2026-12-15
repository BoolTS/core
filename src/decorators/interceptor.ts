import type { TConstructor } from "../utils";

import { interceptorKey } from "../constants/keys";

export type TInterceptorMetadata = undefined;

export const Interceptor =
    <T extends TConstructor>() =>
    (target: T) => {
        const metadata: TInterceptorMetadata = undefined;

        Reflect.defineMetadata(interceptorKey, metadata, target);
    };

export default Interceptor;
