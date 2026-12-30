import { isBixieDeveloper } from "../bixieDevelopers.js";
import {
    startBixieWeb,
    reloadBixieWeb,
    stopBixieWeb
} from "../bixieWebRepositoryManager.js";

const WEB_CONTROL_ACTIONS = new Map([
    ["iniciar", "start"],
    ["ejecutar", "start"],
    ["start", "start"],
    ["reload", "reload"],
    ["recargar", "reload"],
    ["apagar", "stop"],
    ["shutdown", "stop"],
    ["stop", "stop"]
]);

export function resolveBixieWebControlAction(commandName) {
    return WEB_CONTROL_ACTIONS.get(String(commandName || "").trim().toLowerCase()) || null;
}

export async function handleBixieWebControlPrefix(message, commandName, args = []) {
    const action = resolveBixieWebControlAction(commandName);
    if (!action) return false;

    if (!isBixieDeveloper(message?.author?.id)) {
        await message.reply("This command is reserved for verified Bixie developers.").catch(() => {});
        return true;
    }

    const target = String(args[0] || "").trim().toLowerCase();
    if (!["web", "website"].includes(target)) {
        await message.reply(
            "Usage: b;iniciar web, b;reload web or b;apagar web"
        ).catch(() => {});
        return true;
    }

    let statusMessage = null;

    try {
        const initialText = action === "start"
            ? "Preparing Bixie Web and enabling the public pages..."
            : action === "reload"
                ? "Updating Bixie Web from main..."
                : "Disabling the public website pages...";

        statusMessage = await message.reply(initialText);

        const result = action === "start"
            ? await startBixieWeb({ allowCachedOnError: true })
            : action === "reload"
                ? await reloadBixieWeb()
                : await stopBixieWeb();

        const responses = {
            started: "Bixie Web is now enabled and serving from its independent repository.",
            "already-running": "Bixie Web is already enabled.",
            reloaded: "Bixie Web has been updated from main and is serving the latest files.",
            stopped: "The public website pages are disabled. Discord and Matator remain online.",
            "not-running": "The public website pages were already disabled.",
            busy: "A Bixie Web operation is already in progress. Try again when it has finished."
        };

        await statusMessage.edit(
            responses[result.status] || "Bixie Web returned an unexpected status. Check the Altare console."
        ).catch(() => {});
    } catch (error) {
        console.error("[BIXIE][WEB] Control command failed:", error);
        const response = action === "reload"
            ? "Bixie Web could not be updated. Check the Altare console; the previous website state has been kept."
            : action === "stop"
                ? "Bixie Web could not be disabled cleanly. Check the Altare console."
                : "I could not enable Bixie Web. Check the Altare console and repository access.";

        if (statusMessage) {
            await statusMessage.edit(response).catch(() => {});
        } else {
            await message.reply(response).catch(() => {});
        }
    }

    return true;
}
