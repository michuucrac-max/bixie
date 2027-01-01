import { isBixieDeveloper } from "../bixieDevelopers.js";
import {
    startMatatorProcess,
    stopMatatorProcess,
    reloadMatatorProcess
} from "../matatorProcessManager.js";

const MATATOR_CONTROL_ACTIONS = new Map([
    ["ejecutar", "start"],
    ["reload", "reload"],
    ["apagar", "stop"],
    ["shutdown", "stop"],
    ["stop", "stop"]
]);

export function resolveMatatorControlAction(commandName) {
    return MATATOR_CONTROL_ACTIONS.get(String(commandName || "").trim().toLowerCase()) || null;
}

export async function handleMatatorControlPrefix(message, commandName, args = []) {
    const action = resolveMatatorControlAction(commandName);
    if (!action) return false;

    if (!isBixieDeveloper(message?.author?.id)) {
        await message.reply("This command is reserved for verified Bixie developers.").catch(() => {});
        return true;
    }

    const target = String(args[0] || "").trim().toLowerCase();
    if (target !== "matator") {
        await message.reply(
            "Usage: b;ejecutar matator, b;reload matator or b;apagar matator"
        ).catch(() => {});
        return true;
    }

    let statusMessage = null;

    try {
        const initialText = action === "start"
            ? "Preparing the independent Matator process..."
            : action === "reload"
                ? "Stopping Matator and updating its code from main..."
                : "Stopping the independent Matator process...";

        statusMessage = await message.reply(initialText);

        const result = action === "start"
            ? await startMatatorProcess({ discordClient: message?.client })
            : action === "reload"
                ? await reloadMatatorProcess({ discordClient: message?.client })
                : await stopMatatorProcess();

        const responses = {
            started: "Matator process launched. Check the Altare console for its Gateway connection status.",
            "already-running": "Matator is already running.",
            preparing: "Matator is already being prepared.",
            stopping: "Matator is already stopping.",
            reloading: "Matator is already being reloaded.",
            reloaded: "Matator has been updated from main and restarted successfully.",
            stopped: "Matator has been shut down. Bixie on Discord is still running.",
            "not-running": "Matator was not running.",
            "shutting-down": "Bixie is shutting down; Matator was not started."
        };
        await statusMessage.edit(
            responses[result.status] || "Matator returned an unexpected status. Check the Altare console."
        ).catch(() => {});
    } catch (error) {
        console.error("[BIXIE][MATATOR] Control command failed:", error);
        const response = action === "reload"
            ? "Matator could not be reloaded. Check the Altare console; the update or dependency installation may have failed."
            : action === "stop"
                ? "Matator could not be stopped cleanly. Check the Altare console."
                : "I could not start Matator. Check its protected environment variables and the Altare console logs.";

        if (statusMessage) {
            await statusMessage.edit(response).catch(() => {});
        } else {
            await message.reply(response).catch(() => {});
        }
    }

    return true;
}
