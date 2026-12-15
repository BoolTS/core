import type { TConstructor } from "../utils";
export declare const Injectable: <T extends TConstructor>() => (target: T) => void;
export default Injectable;
