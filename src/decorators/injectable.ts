import type { TConstructor } from "../utils";

import { injectableKey } from "../constants/keys";
import { defineMetadata } from "../utils/metadata";

export const Injectable =
    <T extends TConstructor>() =>
    (target: T) =>
        defineMetadata(injectableKey, undefined, target);

export default Injectable;
