import type { TConstructor } from "../utils";
export type TInterceptorMetadata = undefined;
export declare const Interceptor: <T extends TConstructor>() => (target: T) => void;
export default Interceptor;
