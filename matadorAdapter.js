import { EventEmitter } from "node:events";
import WebSocket from "ws";
import { stripMatadorEmojis } from "./matadorCommandBridge.js";

function normalizeBaseUrl(value) {
    const parsed = new URL(value || "https://matador.chat");

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("MATADOR_URL debe utilizar HTTPS (HTTP solo para pruebas locales).");
    }

    if (parsed.protocol === "http:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) {
        throw new Error("MATADOR_URL solo puede utilizar HTTP en localhost.");
    }

    return parsed.origin;
}

function sanitizeMatadorBody(value) {
    if (typeof value === "string") return stripMatadorEmojis(value);
    if (Array.isArray(value)) return value.map(sanitizeMatadorBody);
    if (value && typeof value === "object" && !ArrayBuffer.isView(value)) {
        return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, sanitizeMatadorBody(entry)]));
    }
    return value;
}
function parseResponseBody(raw) {
    if (!raw) return null;

    try {
        return JSON.parse(raw);
    } catch {
        return { message: raw.slice(0, 500) };
    }
}

function delay(milliseconds) {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
}

/**
 * Cliente mínimo para la API HTTP y el Gateway WebSocket de Matador.
 * El token solo se lee desde MATADOR_TOKEN y nunca se registra en consola.
 */
export class MatadorClient extends EventEmitter {
    constructor(options = {}) {
        super();

        this.token = String(options.token ?? process.env.MATADOR_TOKEN ?? "").trim();
        this.baseUrl = normalizeBaseUrl(options.baseUrl ?? process.env.MATADOR_URL);
        this.appId = String(options.appId ?? process.env.MATADOR_APP_ID ?? "").trim();
        this.permissionMap = options.permissionMap ?? process.env.MATADOR_PERMISSION_MAP ?? "";

        this.apiBase = new URL("/api/v1/", this.baseUrl);
        this.gatewayUrl = new URL("/api/v1/gateway", this.baseUrl);
        this.gatewayUrl.protocol = this.gatewayUrl.protocol === "https:" ? "wss:" : "ws:";

        this.bot = null;
        this.readyData = null;
        this.socket = null;
        this.reconnectTimer = null;
        this.reconnectAttempt = 0;
        this.stopping = false;
    }

    assertToken() {
        if (!this.token) {
            throw new Error("Falta MATADOR_TOKEN. Configura el token en las variables de entorno de Altare.");
        }
    }

    async request(path, options = {}) {
        this.assertToken();

        const url = new URL(String(path).replace(/^\//, ""), this.apiBase);
        const headers = {
            Authorization: `Bot ${this.token}`,
            Accept: "application/json",
            ...(options.headers || {})
        };

        const init = {
            method: options.method || "GET",
            headers,
            signal: options.signal
        };

        if (options.raw !== undefined) {
            headers["Content-Type"] = String(options.contentType || "application/octet-stream");
            init.body = options.raw;
        } else if (options.body !== undefined) {
            headers["Content-Type"] = "application/json";
            init.body = JSON.stringify(sanitizeMatadorBody(options.body));
        }

        // Matador indica esperar un segundo tras slow_down (HTTP 429).
        // Limitamos los reintentos para no mantener una interacción bloqueada.
        const maxAttempts = options.retryRateLimit === false ? 1 : 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
            const response = await fetch(url, init);
            const raw = await response.text();
            const data = parseResponseBody(raw);

            if (response.status === 429 && data?.code === "slow_down" && attempt < maxAttempts) {
                await delay(1000);
                continue;
            }

            if (!response.ok) {
                const message = String(data?.message || `Matador API respondió HTTP ${response.status}.`);
                const error = new Error(message);
                error.status = response.status;
                error.code = data?.code || "matador_api_error";
                throw error;
            }

            return data;
        }

        throw new Error("Matador API no respondió después de los reintentos permitidos.");
    }

    async getBot() {
        this.bot = await this.request("bot");
        return this.bot;
    }

    async uploadMedia(data, contentType = "application/octet-stream") {
        if (!data || !(Buffer.isBuffer(data) || data instanceof Uint8Array)) {
            throw new TypeError("uploadMedia requiere bytes de imagen.");
        }
        return this.request("media", {
            method: "POST",
            raw: data,
            contentType
        });
    }

    /**
     * Reemplaza la lista completa de comandos, tal como indica Matador.
     * Por seguridad, esta función nunca se ejecuta automáticamente salvo que
     * el proceso de inicio lo solicite de forma explícita.
     */
    async registerCommands(commands, options = {}) {
        const appId = String(options.appId || this.appId).trim();
        if (!appId) {
            throw new Error("Falta MATADOR_APP_ID para registrar comandos.");
        }
        if (!Array.isArray(commands)) {
            throw new TypeError("commands debe ser una lista.");
        }

        // Matador stores one application-wide catalogue. Normalize duplicate
        // names here as a final guard even if a caller bypasses the bridge.
        const seenNames = new Set();
        const uniqueCommands = [];
        for (const command of commands) {
            const name = String(command?.name || "").trim().toLowerCase();
            if (!name || seenNames.has(name)) continue;
            seenNames.add(name);
            uniqueCommands.push(command);
        }
        if (uniqueCommands.length > 100) {
            throw new RangeError("Matador admite como máximo 100 comandos por aplicación.");
        }

        const query = options.serverId
            ? `?server=${encodeURIComponent(String(options.serverId))}`
            : "";

        return this.request(`apps/${encodeURIComponent(appId)}/commands${query}`, {
            method: "PUT",
            body: uniqueCommands
        });
    }

    async replyInteraction(interactionId, interactionToken, payload) {
        if (!interactionId || !interactionToken) {
            throw new TypeError("La interacción no contiene id y token.");
        }

        return this.request(
            `interactions/${encodeURIComponent(String(interactionId))}/${encodeURIComponent(String(interactionToken))}`,
            { method: "POST", body: payload }
        );
    }

    async editInteraction(interactionId, interactionToken, payload) {
        if (!interactionId || !interactionToken) {
            throw new TypeError("La interacción no contiene id y token.");
        }

        return this.request(
            `interactions/${encodeURIComponent(String(interactionId))}/${encodeURIComponent(String(interactionToken))}`,
            { method: "PATCH", body: payload }
        );
    }

    async retractInteraction(interactionId, interactionToken) {
        if (!interactionId || !interactionToken) {
            throw new TypeError("La interacción no contiene id y token.");
        }

        return this.request(
            `interactions/${encodeURIComponent(String(interactionId))}/${encodeURIComponent(String(interactionToken))}`,
            { method: "DELETE" }
        );
    }

    async start() {
        this.assertToken();
        await this.getBot();
        this.stopping = false;
        this.connectGateway();
        return this.bot;
    }

    connectGateway() {
        if (this.stopping || this.socket) return;

        const socket = new WebSocket(this.gatewayUrl, {
            headers: { Authorization: `Bot ${this.token}` },
            handshakeTimeout: 15000,
            perMessageDeflate: false
        });

        this.socket = socket;

        socket.on("open", () => {
            this.emit("gatewayOpen");
        });

        socket.on("message", raw => {
            let packet;

            try {
                packet = JSON.parse(raw.toString());
            } catch {
                this.emit("gatewayWarning", "Se recibió un evento que no era JSON válido.");
                return;
            }

            if (!packet || typeof packet.t !== "string") {
                this.emit("gatewayWarning", "Se recibió un evento sin el campo t.");
                return;
            }

            if (packet.t === "READY") {
                this.readyData = packet.d ?? null;
                this.reconnectAttempt = 0;
                this.emit("ready", this.readyData);
            }

            this.emit("event", { type: packet.t, data: packet.d ?? null });
            this.emit(packet.t, packet.d ?? null);
        });

        socket.on("error", error => {
            // No se emite el evento especial "error" de EventEmitter porque,
            // sin un listener, Node.js lo convierte en una excepción.
            this.emit("gatewayError", error);
        });

        socket.on("close", (code, reason) => {
            if (this.socket === socket) {
                this.socket = null;
                this.readyData = null;
            }

            this.emit("gatewayClose", {
                code,
                reason: reason?.toString?.() || ""
            });

            this.scheduleReconnect();
        });
    }

    scheduleReconnect() {
        if (this.stopping || this.reconnectTimer) return;

        const baseDelay = Math.min(1000 * (2 ** this.reconnectAttempt), 30000);
        const jitter = Math.floor(Math.random() * 500);
        const delayMs = baseDelay + jitter;
        this.reconnectAttempt += 1;

        this.emit("reconnecting", { attempt: this.reconnectAttempt, delay: delayMs });

        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connectGateway();
        }, delayMs);
    }

    stop() {
        this.stopping = true;

        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        const socket = this.socket;
        this.socket = null;

        if (socket && socket.readyState !== WebSocket.CLOSED) {
            try {
                socket.close(1000, "Bixie shutdown");
            } catch {
                socket.terminate();
            }
        }
    }
}
