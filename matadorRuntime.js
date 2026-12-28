import { MatadorClient } from "./matadorAdapter.js";

function getInteractionCommandName(interaction) {
    const candidates = [
        interaction?.name,
        interaction?.command_name,
        interaction?.command?.name,
        interaction?.data?.name
    ];

    return String(candidates.find(value => typeof value === "string" && value.trim()) || "")
        .trim()
        .toLowerCase();
}

/**
 * Creates the optional Matador sidecar used by the normal Bixie process.
 * When MATADOR_TOKEN is absent, Discord startup remains completely unchanged.
 */
export function createMatadorRuntime({
    env = process.env,
    logger = console,
    clientFactory = options => new MatadorClient(options)
} = {}) {
    const token = String(env.MATADOR_TOKEN || "").trim();
    if (!token) return null;

    const appId = String(env.MATADOR_APP_ID || "").trim();
    const registerPing = String(env.MATADOR_REGISTER_PING || "").trim().toLowerCase() === "true";

    const client = clientFactory({
        token,
        baseUrl: env.MATADOR_URL,
        appId
    });

    client.on("gatewayOpen", () => {
        logger.info("[BIXIE][MATADOR] Gateway WebSocket conectado.");
    });

    client.on("ready", ready => {
        const botId = ready?.user?.id || ready?.bot?.id || client.bot?.id || "disponible";
        logger.info("[BIXIE][MATADOR] READY recibido. Bot:", String(botId));
    });

    client.on("gatewayClose", ({ code }) => {
        logger.warn("[BIXIE][MATADOR] Gateway desconectado (código " + code + ").");
    });

    client.on("reconnecting", ({ attempt, delay }) => {
        logger.warn("[BIXIE][MATADOR] Reconexión " + attempt + " en " + delay + " ms.");
    });

    client.on("gatewayError", error => {
        logger.error("[BIXIE][MATADOR] Error del Gateway:", error?.message || "Error desconocido.");
    });

    client.on("gatewayWarning", message => {
        logger.warn("[BIXIE][MATADOR] Aviso del Gateway:", message);
    });

    client.on("INTERACTION", async interaction => {
        if (getInteractionCommandName(interaction) !== "ping") return;

        try {
            await client.replyInteraction(interaction?.id, interaction?.token, {
                content: "🌷 ¡Pong! Bixie está conectada correctamente a Matador."
            });
        } catch (error) {
            logger.error("[BIXIE][MATADOR] No se pudo responder a /ping:", error?.message || error);
        }
    });

    async function start() {
        if (registerPing && !appId) {
            throw new Error("MATADOR_REGISTER_PING=true requiere MATADOR_APP_ID.");
        }

        await client.start();
        logger.info("[BIXIE][MATADOR] Autenticación HTTP correcta. Esperando eventos del Gateway.");

        if (registerPing) {
            // Matador replaces the entire command list. This is intentionally opt-in
            // and only registers /ping for a fresh or dedicated test application.
            await client.registerCommands([{
                name: "ping",
                about: "Comprueba si Bixie está conectada a Matador.",
                kind: "chat",
                options: []
            }], { appId });

            logger.info("[BIXIE][MATADOR] Comando /ping registrado.");
        }
    }

    return Object.freeze({
        client,
        start,
        stop() {
            client.stop();
        }
    });
}
