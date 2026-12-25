export const isWebSocketUpgrade = (request: Request): boolean => {
    const { method, headers } = request;

    return (
        method === "GET" &&
        headers.get("upgrade")?.toLowerCase() === "websocket" &&
        !!headers.get("connection")?.toLowerCase().includes("upgrade")
    );
};
