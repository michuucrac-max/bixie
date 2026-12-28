import "dotenv/config";
import { MatadorClient } from "./matadorAdapter.js";

const client = new MatadorClient();

function getCommandName(interaction) {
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

client.on("gatewayOpen", () => {
    console.log("[BIXIE][MATADOR] Gateway WebSocket conectado.");
});

client.on("ready", () => {
    console.log("[BIXIE][MATADOR] READY recibido. Bixie ya puede recibir eventos.");
});

client.on("gatewayClose", ({ code }) => {
    console.warn(`[BIXIE][MATADOR] Gateway desconectado (código ${code}).`);
});

client.on("reconnecting", ({ attempt, delay }) => {
    console.warn(`[BIXIE][MATADOR] Reconexión ${attempt} en ${delay} ms.`);
});

client.on("gatewayError", error => {
    console.error("[BIXIE][MATADOR] Error del Gateway:", error?.message || "Error desconocido.");
});

client.on("gatewayWarning", message => {
    console.warn("[BIXIE][MATADOR] Aviso del Gateway:", message);
});

client.on("INTERACTION", async interaction => {
    // Primer comando de comprobación. El resto de comandos se migrarán
    // mediante adaptadores específicos, sin importar Discord.js aquí.
    if (getCommandName(interaction) !== "ping") return;

    try {
        await client.replyInteraction(interaction?.id, interaction?.token, {
            content: "🌷 ¡Pong! Bixie está conectada correctamente a Matador."
        });
    } catch (error) {
        console.error("[BIXIE][MATADOR] No se pudo responder a /ping:", error.message);
    }
});

async function start() {
    const appId = String(process.env.MATADOR_APP_ID || "").trim();
    const registerPing = String(process.env.MATADOR_REGISTER_PING || "").trim().toLowerCase() === "true";

    await client.start();
    console.log("[BIXIE][MATADOR] Autenticación HTTP correcta. Esperando eventos del Gateway.");

    if (registerPing) {
        if (!appId) {
            throw new Error("MATADOR_REGISTER_PING=true requiere MATADOR_APP_ID.");
        }

        // Matador reemplaza toda la lista al registrar comandos. Esta opción
        // registra únicamente /ping y debe activarse solo en una app nueva/de pruebas.
        await client.registerCommands([{
            name: "ping",
            about: "Comprueba si Bixie está conectada a Matador.",
            kind: "chat",
            options: []
        }], { appId });

        console.log("[BIXIE][MATADOR] Comando /ping registrado.");
    } else {
        console.log("[BIXIE][MATADOR] Registro automático de comandos desactivado; no se ha reemplazado ningún comando.");
    }
}

function shutdown(signal) {
    console.log(`[BIXIE][MATADOR] Cerrando por ${signal}...`);
    client.stop();
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));

start().catch(error => {
    console.error("[BIXIE][MATADOR] No se pudo iniciar:", error.message);
    client.stop();
    process.exitCode = 1;
});
