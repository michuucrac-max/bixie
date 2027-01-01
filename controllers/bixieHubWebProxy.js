import express from "express";
import path from "node:path";
import { getBixieHubPublicDirectory, isBixieHubEnabled } from "../bixieHubRepositoryManager.js";

const DEFAULT_PUBLIC_HOST = "bixiehub.go.altare.global";
function firstHeader(value) { return String(value || "").split(",")[0].trim(); }
function normaliseHost(value) {
    const raw = firstHeader(value);
    if (!raw) return "";
    try { return new URL(raw.includes("://") ? raw : "http://" + raw).hostname.toLowerCase(); }
    catch { return ""; }
}
function hostFromForwarded(value) {
    const firstHop = firstHeader(value);
    const match = firstHop.match(/(?:^|;)\s*host=(?:"([^"]+)"|([^;,\s]+))/i);
    return (match?.[1] || match?.[2] || "").trim();
}
function trustedProxy(req) {
    const trust = req.app?.get?.("trust proxy fn");
    if (typeof trust !== "function") return false;
    try { return Boolean(trust(req.socket?.remoteAddress, 0)); } catch { return false; }
}
export function isBixieHubWebHost(requestHost, publicHost = process.env.BIXIE_HUB_PUBLIC_HOST || DEFAULT_PUBLIC_HOST) {
    const actual = normaliseHost(requestHost);
    const expected = normaliseHost(publicHost);
    return Boolean(actual && expected && actual === expected);
}
export function createBixieHubWebProxy({
    publicHost = process.env.BIXIE_HUB_PUBLIC_HOST || DEFAULT_PUBLIC_HOST,
    publicDirectory = getBixieHubPublicDirectory(),
    isEnabled = isBixieHubEnabled
} = {}) {
    const staticFiles = express.static(path.resolve(publicDirectory), {
        etag: true,
        maxAge: "1h",
        index: "index.html",
        setHeaders(res, filePath) {
            const file = path.basename(filePath);
            if (path.extname(file).toLowerCase() === ".html" || /\.(?:css|js)$/i.test(file)) {
                res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
                res.setHeader("Pragma", "no-cache");
                res.setHeader("Expires", "0");
            }
        }
    });
    return function bixieHubWebProxy(req, res, next) {
        const candidates = [
            req.hostname,
            ...(trustedProxy(req) ? [req.get("x-forwarded-host"), hostFromForwarded(req.get("forwarded"))] : []),
            req.get("host") || req.headers.host
        ].filter(Boolean);
        if (!candidates.some(value => isBixieHubWebHost(value, publicHost))) return next();
        if (!isEnabled()) {
            res.setHeader("Cache-Control", "no-store");
            res.setHeader("Retry-After", "30");
            return res.status(503).type("text/plain").send("Bixie Hub todavía se está iniciando. Vuelve a cargar esta página en unos segundos.");
        }
        return staticFiles(req, res, error => {
            if (error) return next(error);
            if (res.headersSent) return;
            res.setHeader("Cache-Control", "no-store");
            return res.status(404).type("text/plain").send("No se encontró esta página de Bixie Hub.");
        });
    };
}
export function mountBixieHubWebProxy(app, options = {}) {
    app.use(createBixieHubWebProxy(options));
}
