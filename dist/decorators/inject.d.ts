import type { TConstructor } from "../utils";
export declare const Inject: <T extends TConstructor, K extends TConstructor>(definition: T | string | symbol) => (target: K, _methodName: string | symbol | undefined, parameterIndex: number) => void;
export default Inject;
