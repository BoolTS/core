import { Objects } from "../constants";

const statusTexts = new Map<number, string>(
    Object.values(Objects.httpStatuses).map(({ status, statusText }) => [status, statusText])
);

export const inferStatusText = (httpCode: number): string =>
    statusTexts.get(httpCode) ?? "Unknown error";

type TCallable = <T>(...args: T[]) => unknown;

export const hasCallSignature = (value: unknown): value is TCallable => {
    return (
        typeof value === "function" &&
        !(
            value.prototype &&
            Object.getOwnPropertyDescriptor(value, "prototype")?.writable === false
        )
    );
};
