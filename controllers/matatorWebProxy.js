import http from "node:http";
import { isMatatorProcessRunning } from "../matatorProcessManager.js";

const DEFAULT_PUBLIC_HOST = "bixiematator.go.altare.global";

function firstHeaderValue(value) {
    return String(value || "").split(",")[0].trim();
}

function normaliseHost(value) {
    const raw = firstHeaderValue(value);
    if (!raw) return "";
    try {
        return new URL(raw.includes("://") ? raw : "http://" + raw).hostname.toLowerCase();
    } catch {
        return "";
    }
}

function hostFromForwardedHeader(value) {
    const firstHop = firstHeaderValue(value);
    const match = firstHop.match(/(?:^|;)\\s*host=(?:"([^"]+)"|([^;,\\s]+))/i);
    return (match?.[1] || match?.[2] || "").trim();
}

function isTrustedProxyRequest(req) {
    const trustProxy = req.app?.get?.("trust proxy fn");
    if (typeof trustProxy !== "function") return false;
    try {
        return Boolean(trustProxy(req.socket?.remoteAddress, 0));
    } catch {
        return false;
    }
}

export function isMatatorWebHost(requestHost, publicHost = process.env.BIXIE_MATATOR_PUBLIC_HOST || DEFAULT_PUBLIC_HOST) {
    const actual = normaliseHost(requestHost);
    const expected = normaliseHost(publicHost);
    return Boolean(actual && expected && actual === expected);
}

export function createMatatorWebProxy({
    publicHost = process.env.BIXIE_MATATOR_PUBLIC_HOST || DEFAULT_PUBLIC_HOST,
    upstreamHost = "127.0.0.1",
    upstreamPort = Number(process.env.MATATOR_DASHBOARD_PORT || 10001),
    isRunning = isMatatorProcessRunning
} = {}) {
    return function matatorWebProxy(req, res, next) {
        const trustedProxy = isTrustedProxyRequest(req);
        const hostCandidates = [
            req.hostname,
            ...(trustedProxy ? [
                req.get("x-forwarded-host"),
                hostFromForwardedHeader(req.get("forwarded"))
            ] : []),
            req.get("host") || req.headers.host
        ].filter(Boolean);
        const matchedHost = hostCandidates.find(value => isMatatorWebHost(value, publicHost));
        if (!matchedHost) return next();
        const originalHost = firstHeaderValue(matchedHost);

        if (!isRunning()) {
            res.setHeader("Cache-Control", "no-store");
            res.setHeader("Retry-After", "30");
            return res.status(503).type("text/plain").send(
                "Bixie Matator está detenido. Inicia el proceso Matator desde el control de Bixie."
            );
        }

        const headers = { ...req.headers };
        const connectionTokens = String(headers.connection || "")
            .split(",")
            .map(value => value.trim().toLowerCase())
            .filter(Boolean);
        for (const name of [
            "connection", "keep-alive", "proxy-connection", "transfer-encoding",
            "upgrade", "trailer", "te", "expect", "proxy-authorization",
            "proxy-authenticate", ...connectionTokens
        ]) delete headers[name];

        headers.host = originalHost;
        headers["x-forwarded-host"] = originalHost;
        headers["x-forwarded-proto"] = req.protocol || "https";
        headers["x-forwarded-for"] = req.ip || req.socket.remoteAddress || "";

        const parsedJsonBody = req.body !== undefined &&
            req.body !== null &&
            String(req.headers["content-type"] || "").toLowerCase().includes("application/json") &&
            !["GET", "HEAD"].includes(req.method);
        const body = parsedJsonBody ? Buffer.from(JSON.stringify(req.body)) : null;
        if (body) {
            headers["content-type"] = "application/json";
            headers["content-length"] = String(body.length);
        }

        const upstream = http.request({
            hostname: upstreamHost,
            port: upstreamPort,
            path: req.originalUrl || req.url || "/",
            method: req.method,
            headers
        }, upstreamResponse => {
            res.status(upstreamResponse.statusCode || 502);
            for (const [name, value] of Object.entries(upstreamResponse.headers)) {
                if (value !== undefined && ![
                    "connection", "keep-alive", "transfer-encoding", "upgrade", "trailer"
                ].includes(name.toLowerCase())) {
                    res.setHeader(name, value);
                }
            }
            upstreamResponse.pipe(res);
        });

        upstream.on("error", error => {
            console.error("[BIXIE][MATATOR][PROXY] Upstream request failed:", error.message);
            if (!res.headersSent) {
                res.status(503).type("text/plain").send(
                    "El dashboard de Bixie Matator no responde. Comprueba que el proceso Matator esté iniciado."
                );
            } else {
                res.destroy(error);
            }
        });

        req.on("aborted", () => upstream.destroy());
        res.on("close", () => {
            if (!res.writableEnded) upstream.destroy();
        });

        if (body) upstream.end(body);
        else req.pipe(upstream);
    };
}

export function mountMatatorWebProxy(app, options = {}) {
    app.use(createMatatorWebProxy(options));
}
