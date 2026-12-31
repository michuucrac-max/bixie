import http from "node:http";
import { isBridgeProcessRunning } from "../bridgeProcessManager.js";

const DEFAULT_PUBLIC_HOST = "bixie-bridge.go.altare.global";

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

export function isBridgeWebHost(requestHost, publicHost = process.env.BIXIE_BRIDGE_PUBLIC_HOST || DEFAULT_PUBLIC_HOST) {
    const actual = normaliseHost(requestHost);
    const expected = normaliseHost(publicHost);
    return Boolean(actual && expected && actual === expected);
}

export function createBridgeWebProxy({
    publicHost = process.env.BIXIE_BRIDGE_PUBLIC_HOST || DEFAULT_PUBLIC_HOST,
    upstreamHost = "127.0.0.1",
    upstreamPort = Number(process.env.BIXIE_BRIDGE_PORT || 10002),
    isRunning = isBridgeProcessRunning
} = {}) {
    return function bridgeWebProxy(req, res, next) {
        // Hosting proxies may preserve the public host in X-Forwarded-Host
        // while replacing the regular Host header with their internal upstream name.
        // Express trust proxy is enabled by the Bixie entry point, so req.hostname
        // also resolves the forwarded public hostname when the proxy provides it.
        const trustedProxy = isTrustedProxyRequest(req);
        const hostCandidates = [
            req.hostname,
            ...(trustedProxy ? [
                req.get("x-forwarded-host"),
                hostFromForwardedHeader(req.get("forwarded"))
            ] : []),
            req.get("host") || req.headers.host
        ].filter(Boolean);
        const matchedHost = hostCandidates.find(value => isBridgeWebHost(value, publicHost));
        if (!matchedHost) return next();
        const originalHost = firstHeaderValue(matchedHost);

        if (!isRunning()) {
            res.setHeader("Cache-Control", "no-store");
            res.setHeader("Retry-After", "30");
            return res.status(503).type("text/plain").send(
                "Bixie Bridge está detenido. Un desarrollador verificado puede iniciarlo con b;iniciar bridge."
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

        // Preserve the public host so Bridge can compare the browser Origin safely.
        headers.host = originalHost;
        headers["x-forwarded-host"] = originalHost;
        headers["x-forwarded-proto"] = req.protocol || "https";
        headers["x-forwarded-for"] = req.ip || req.socket.remoteAddress || "";

        // express.json() may have consumed JSON bodies before the proxy is reached.
        // Multipart uploads remain streaming request bodies and are piped unchanged.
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
            console.error("[BIXIE][BRIDGE][PROXY] Upstream request failed:", error.message);
            if (!res.headersSent) {
                res.status(503).type("text/plain").send(
                    "El servicio Bixie Bridge no responde. Comprueba su estado con b;estado bridge."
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

export function mountBridgeWebProxy(app, options = {}) {
    app.use(createBridgeWebProxy(options));
}
