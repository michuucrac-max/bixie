import "dotenv/config";
import { createMatadorRuntime } from "./runtime.js";
import { setMatadorRuntime } from "./state.js";
import {
    dispatchMatadorSlashInteraction,
    dispatchMatadorComponentInteraction,
    dispatchMatadorPrefixMessage,
    dispatchMatadorMemberEvent
} from "./command-dispatcher.js";

// Matador owns its Gateway, interaction dispatch and process lifecycle.
// This module deliberately does not import the Discord Client or its entrypoint.
export const matadorRuntime = createMatadorRuntime({
    onInteraction: dispatchMatadorSlashInteraction,
    onComponentInteraction: dispatchMatadorComponentInteraction,
    onMessageCreate: dispatchMatadorPrefixMessage,
    onMemberEvent: dispatchMatadorMemberEvent
});
setMatadorRuntime(matadorRuntime);

if (matadorRuntime) {
    let stopping = false;
    const stop = signal => {
        if (stopping) return;
        stopping = true;
        console.log("[BIXIE][MATADOR] Shutting down on " + signal + "...");
        matadorRuntime.stop();
    };
    process.once("SIGTERM", () => stop("SIGTERM"));
    process.once("SIGINT", () => stop("SIGINT"));

    matadorRuntime.start().catch(error => {
        console.error("[BIXIE][MATADOR] The connection could not be started:", error?.stack || error?.message || error);
        matadorRuntime.stop();
        // Matador is an optional sidecar; keep Discord and the public website online.
    });
}

export default matadorRuntime;
