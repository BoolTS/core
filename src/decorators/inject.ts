import type { TConstructor } from "../utils";

import { injectKey } from "../constants/keys";
import { defineMetadata, getInheritedMetadata } from "../utils/metadata";

export const Inject =
    <T extends TConstructor, K extends TConstructor>(definition: T | string | symbol) =>
    (target: K, _methodName: string | symbol | undefined, parameterIndex: number) => {
        const designParameterTypes: unknown[] = [
            ...(getInheritedMetadata<unknown[]>(injectKey, target) || [])
        ];

        designParameterTypes[parameterIndex] = definition;

        defineMetadata(injectKey, designParameterTypes, target);
    };

export default Inject;
