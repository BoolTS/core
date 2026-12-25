import type { TConstructor } from "../utils";
import type { THttpMetadata } from "./http";

import { controllerHttpKey, controllerKey } from "../constants/keys";
import { defineMetadata, getMetadata } from "../utils/metadata";

export type TControllerMetadata = Required<{
    prefix: string;
    httpMetadata: THttpMetadata;
}>;

export const Controller =
    <T extends TConstructor>(prefix?: string) =>
    (target: T) => {
        const metadata: TControllerMetadata = {
            prefix: !prefix?.startsWith("/") ? `/${prefix || ""}` : prefix,
            httpMetadata: [...(getMetadata(controllerHttpKey, target) || [])]
        };

        defineMetadata(controllerKey, metadata, target);
    };

export default Controller;
