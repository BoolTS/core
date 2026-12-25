import type { TConstructor } from "../utils";

import { guardKey } from "../constants/keys";
import { defineMetadata } from "../utils/metadata";

export type TGuardMetadata = undefined;

export const Guard =
    <T extends TConstructor>() =>
    (target: T) => {
        if (!("enforce" in target.prototype) || typeof target.prototype.enforce !== "function") {
            return;
        }

        const metadata = undefined;

        defineMetadata(guardKey, metadata, target);

        return target;
    };

export default Guard;
