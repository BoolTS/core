import type { TConstructor } from "../utils";

import {
    containerKey,
    controllerKey,
    guardKey,
    injectableKey,
    interceptorKey,
    middlewareKey,
    moduleKey,
    webSocketKey
} from "../constants/keys";
import { defineMetadata, hasMetadata } from "../utils/metadata";

type TInstances = Array<TConstructor>;
type TLoaders<TConfig extends {} = {}> = Record<
    string | symbol,
    (args: { config: TConfig }) => [string | symbol, unknown] | Promise<[string | symbol, unknown]>
>;
export type TModuleConfig<TConfig> =
    | TConfig
    | (() => TConfig | Promise<TConfig>)
    | Readonly<{
          key: symbol;
          value: TConfig | (() => TConfig | Promise<TConfig>);
      }>;

export type TModuleOptions<TConfig extends {} = {}> =
    | Partial<{
          config: TModuleConfig<TConfig>;
          prefix: string;
          dependencies: TInstances;
          loaders: TLoaders<TConfig>;
          middlewares: TInstances;
          guards: TInstances;
          controllers: TInstances;
          interceptors: TInstances;
          webSockets: TInstances;
      }>
    | undefined;

export type TModuleMetadata<TConfig extends {} = {}> =
    | Partial<{
          config: TModuleConfig<TConfig>;
          prefix: string;
          dependencies: TInstances;
          loaders: TLoaders<TConfig>;
          middlewares: TInstances;
          guards: TInstances;
          controllers: TInstances;
          interceptors: TInstances;
          webSockets: TInstances;
      }>
    | undefined;

export const Module =
    <TConfig extends {} = {}, K extends TConstructor = TConstructor>(
        args?: TModuleOptions<TConfig>
    ) =>
    (target: K) => {
        if (hasMetadata(containerKey, target)) {
            throw new Error(
                `Conflict detected! ${target.name} class cannot be both a Module and a Container.`
            );
        }

        const { middlewares, guards, interceptors, controllers, dependencies, webSockets } =
            args || {};

        if (middlewares) {
            for (let i = 0; i < middlewares.length; i++) {
                if (!hasMetadata(middlewareKey, middlewares[i])) {
                    throw Error(`${middlewares[i].name} is not a middleware.`);
                }
            }
        }

        if (guards) {
            for (let i = 0; i < guards.length; i++) {
                if (!hasMetadata(guardKey, guards[i])) {
                    throw Error(`${guards[i].name} is not a guard.`);
                }
            }
        }

        if (interceptors) {
            for (let i = 0; i < interceptors.length; i++) {
                if (!hasMetadata(interceptorKey, interceptors[i])) {
                    throw Error(`${interceptors[i].name} is not a interceptor.`);
                }
            }
        }

        if (controllers) {
            for (let i = 0; i < controllers.length; i++) {
                if (!hasMetadata(controllerKey, controllers[i])) {
                    throw Error(`${controllers[i].name} is not a controller.`);
                }
            }
        }

        if (dependencies) {
            for (let i = 0; i < dependencies.length; i++) {
                if (!hasMetadata(injectableKey, dependencies[i])) {
                    throw Error(`${dependencies[i].name} is not an injectable.`);
                }
            }
        }

        if (webSockets) {
            for (let i = 0; i < webSockets.length; i++) {
                if (!hasMetadata(webSocketKey, webSockets[i])) {
                    throw Error(`${webSockets[i].name} is not a websocket gateway.`);
                }
            }
        }

        defineMetadata(moduleKey, args, target);
    };

export default Module;
