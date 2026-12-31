import { createServer } from "node:http";

let mainRequestHandler = null;
let listenPromise = null;

export const runtimeHttpServer = createServer((request, response) => {
    if (mainRequestHandler) {
        try {
            return mainRequestHandler(request, response);
        } catch (error) {
            console.error("[BIXIE][HTTP] Error entregando una solicitud a Express:", error?.stack || error);
            if (!response.headersSent) {
                response.writeHead(500, { "content-type": "application/json; charset=utf-8" });
            }
            if (!response.writableEnded) {
                response.end(JSON.stringify({ name: "Bixie", status: "error" }));
            }
            return;
        }
    }

    const pathname = String(request.url || "/").split("?")[0];
    const isHealthProbe = request.method === "GET" && (pathname === "/" || pathname === "/health");
    const isReadinessProbe = request.method === "GET" && pathname === "/ready";
    const statusCode = isHealthProbe ? 200 : 503;

    response.writeHead(statusCode, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store"
    });
    response.end(JSON.stringify({
        name: "Bixie",
        status: "starting",
        phase: "loading-main-module",
        ready: false,
        ...(isReadinessProbe ? { discord: false, database: false } : {})
    }));
});

export function setRuntimeHttpHandler(handler) {
    if (typeof handler !== "function") {
        throw new TypeError("El controlador HTTP principal debe ser una función.");
    }
    mainRequestHandler = handler;
    console.info("[BIXIE][HTTP] Controlador principal de Express conectado al servidor compartido.");
}

export function ensureRuntimeHttpListening(port, host = "0.0.0.0") {
    if (runtimeHttpServer.listening) return Promise.resolve(runtimeHttpServer);
    if (listenPromise) return listenPromise;

    listenPromise = new Promise((resolve, reject) => {
        const onError = error => {
            runtimeHttpServer.off("listening", onListening);
            listenPromise = null;
            reject(error);
        };
        const onListening = () => {
            runtimeHttpServer.off("error", onError);
            resolve(runtimeHttpServer);
        };

        runtimeHttpServer.once("error", onError);
        runtimeHttpServer.once("listening", onListening);
        runtimeHttpServer.listen(port, host);
    });

    return listenPromise;
}

