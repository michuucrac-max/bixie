const EMOJI_ROUTE_PATTERN = /(?:^|\/)guilds\/[^/]+\/emojis(?:\/|$)/i;

function getRoute(request = {}) {
  const route = request.route;
  const routeValue = typeof route === "string"
    ? route
    : route?.fullRoute || route?.bucketRoute || route?.path || route?.route || "";
  return String(request.fullRoute || routeValue || request.path || request.url || "");
}

function getRetryAfter(response = {}) {
  const headers = response.headers;
  const value = typeof headers?.get === "function"
    ? headers.get("retry-after")
    : headers?.["retry-after"] ?? headers?.["Retry-After"];
  if (value === null || value === undefined || String(value).trim() === "") return null;
  // Discord's Retry-After response header is expressed in seconds.
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1_000 : null;
}

function safeRequestDetails(request = {}) {
  return {
    method: String(request.method || "UNKNOWN").toUpperCase(),
    route: getRoute(request).split("?")[0].slice(0, 180) || "unknown"
  };
}

function readDebugField(value, label) {
  const prefix = label.toLowerCase();
  const line = String(value || "").split(/\r?\n/).map(item => item.trim())
    .find(item => item.toLowerCase().startsWith(prefix));
  if (!line) return null;
  const separator = line.indexOf(":");
  return separator < 0 ? null : line.slice(separator + 1).trim() || null;
}

function readMilliseconds(value, label) {
  const raw = readDebugField(value, label);
  if (!raw || !/^\d+(?:\.\d+)?ms$/i.test(raw)) return null;
  return Number(raw.replace(/ms$/i, ""));
}

/**
 * Adds low-volume diagnostics for Discord REST emoji requests.
 * Never logs request bodies, credentials, raw URLs, guild IDs, hashes or raw debug messages.
 */
export function attachDiscordRestDiagnostics(rest, options = {}) {
  if (!rest || typeof rest.on !== "function") {
    throw new TypeError("Se requiere una instancia REST compatible con EventEmitter.");
  }

  const logger = options.logger || console;
  const now = typeof options.now === "function" ? options.now : Date.now;
  const startedAt = now();
  const listeners = [];
  let lastGlobalRateLimitLogAt = null;
  const GLOBAL_RATE_LIMIT_LOG_INTERVAL_MS = 30_000;
  const logGlobalRateLimit = (message, details) => {
    const timestamp = now();
    if (lastGlobalRateLimitLogAt !== null && timestamp - lastGlobalRateLimitLogAt < GLOBAL_RATE_LIMIT_LOG_INTERVAL_MS) return;
    lastGlobalRateLimitLogAt = timestamp;
    logger.warn?.(message, details);
  };

  const listen = (event, handler) => {
    rest.on(event, handler);
    listeners.push([event, handler]);
  };

  listen("response", (request = {}, response = {}) => {
    const details = safeRequestDetails(request);
    if (!EMOJI_ROUTE_PATTERN.test(details.route)) return;
    const status = Number(response.status ?? response.statusCode ?? response.status_code ?? 0) || null;
    logger.info?.("[BIXIE][REST][EMOJI] Respuesta HTTP de Discord.", {
      ...details,
      status,
      retryAfterMs: getRetryAfter(response),
      elapsedSinceDiagnosticsStartMs: Math.max(0, now() - startedAt)
    });
  });

  listen("rateLimited", (data = {}) => {
    const details = safeRequestDetails(data);
    const global = Boolean(data.global);
    if (!global && !EMOJI_ROUTE_PATTERN.test(details.route)) return;
    const payload = {
      ...details,
      global,
      retryAfterMs: Number(data.retryAfter ?? data.timeToReset ?? data.sublimitTimeout) || null,
      limit: Number(data.limit) || null,
      scope: String(data.scope || "unknown").slice(0, 40)
    };
    if (global) logGlobalRateLimit("[BIXIE][REST] Discord aplicó un límite global; discord.js está reintentando.", payload);
    else logger.warn?.("[BIXIE][REST][EMOJI] Discord limitó una operación de emojis.", payload);
  });

  listen("invalidRequestWarning", (data = {}) => {
    logger.warn?.("[BIXIE][REST] Aviso de solicitudes inválidas de Discord.", {
      count: Number(data.count) || null,
      remainingTimeMs: Number(data.remainingTime) || null
    });
  });

  listen("restDebug", message => {
    const value = String(message || "");
    if (/Encountered unexpected 429 rate limit/i.test(value)) {
      const globalValue = readDebugField(value, "Global");
      if (globalValue !== null && /^true$/i.test(globalValue)) {
        logGlobalRateLimit("[BIXIE][REST] Discord aplicó un límite global; discord.js está reintentando.", {
          method: readDebugField(value, "Method")?.toUpperCase() || null,
          retryAfterMs: readMilliseconds(value, "Retry After"),
          scope: readDebugField(value, "Scope")?.slice(0, 40) || null
        });
      }
      // Per-route 429s and queue waits are routine: discord.js retries them.
      // Avoid one console warning for every edited message.
      return;
    }

    if (/Global rate limit hit, blocking all requests/i.test(value)) {
      const match = value.match(/blocking all requests for (\d+(?:\.\d+)?)ms/i);
      logGlobalRateLimit("[BIXIE][REST] Discord bloqueó temporalmente las solicitudes globales.", {
        waitMs: match ? Number(match[1]) : null
      });
    }
  });

  return () => {
    for (const [event, handler] of listeners) {
      if (typeof rest.off === "function") rest.off(event, handler);
      else rest.removeListener?.(event, handler);
    }
    listeners.length = 0;
  };
}
