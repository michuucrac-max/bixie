const pendingMatadorInputs = new Map();
let nextInputId = 0;

function nextFormId() {
    nextInputId = (nextInputId + 1) % 0x7fffffff;
    return "bixie-text-" + Date.now().toString(36) + "-" + nextInputId.toString(36);
}

function readInputValue(interaction, fieldId) {
    const candidates = [
        interaction?.options?.getString?.(fieldId),
        interaction?.fields?.getTextInputValue?.(fieldId),
        interaction?.fields?.getField?.(fieldId)?.value
    ];
    const value = candidates.find(item => item !== undefined && item !== null);
    return value === undefined ? null : String(value);
}

/**
 * Matador does not expose Discord's channel.awaitMessages/createMessageCollector
 * surface. Request free-form dashboard input using Matador's native form system
 * and resolve the waiting feature handler when the matching form is submitted.
 */
export function collectMatadorDashboardText(interaction, prompt, maxLength = 1900) {
    if (typeof interaction?.show_form !== "function") {
        return Promise.resolve(null);
    }

    const formId = nextFormId();
    const userId = String(interaction.user?.id || "");
    const guildId = String(interaction.guildId || "");
    const limit = Math.max(1, Math.min(6000, Number(maxLength) || 1900));
    const label = String(prompt || "Enter your answer").replace(/\s+/g, " ").slice(0, 100) || "Enter your answer";

    return new Promise(resolve => {
        const timeout = setTimeout(() => {
            pendingMatadorInputs.delete(formId);
            resolve(null);
        }, 15 * 60 * 1000);
        timeout.unref?.();

        pendingMatadorInputs.set(formId, {
            userId,
            guildId,
            maxLength: limit,
            resolve,
            timeout
        });

        interaction.show_form(formId, "Edit embed field", [{
            id: "text",
            label: "Value",
            ...(limit > 500 ? { long: true } : {})
        }]).catch(async error => {
            const pending = pendingMatadorInputs.get(formId);
            if (!pending) return;
            clearTimeout(pending.timeout);
            pendingMatadorInputs.delete(formId);
            console.warn("[BIXIE][MATADOR][FORMS] Could not open the form:", error?.message || error, {
                status: error?.status ?? null,
                code: error?.code || null,
                formId,
                fieldCount: 1,
                response: error?.responseData ?? null
            });

            // A rejected form request must still close the original interaction.
            // Otherwise Matador's loading acknowledgement remains on screen.
            try {
                const failurePayload = {
                    content: "Matador could not open this form. Nothing was changed. Select the field again to retry.",
                    private: true
                };
                if (interaction.deferred || interaction.replied) {
                    await interaction.editReply(failurePayload);
                } else {
                    await interaction.reply(failurePayload);
                }
            } catch (replyError) {
                console.warn("[BIXIE][MATADOR][FORMS] Could not acknowledge the failed form request:",
                    replyError?.message || replyError);
            } finally {
                pending.resolve(null);
            }
        });
    });
}

/**
 * Returns true only when this is a form created by collectMatadorDashboardText.
 * Other Matador forms continue to their normal feature handlers.
 */
export async function handleMatadorDashboardTextForm(interaction, logger = console) {
    const formId = String(
        interaction?.formId ||
        interaction?.name ||
        interaction?.customId ||
        ""
    ).trim();
    const pending = pendingMatadorInputs.get(formId);
    if (!pending) return false;

    const userId = String(interaction.user?.id || "");
    const guildId = String(interaction.guildId || "");
    if (!userId || userId !== pending.userId || guildId !== pending.guildId) {
        await interaction.reply({
            content: "Este formulario pertenece a otra persona o servidor.",
            ephemeral: true
        }).catch(() => {});
        return true;
    }

    const value = readInputValue(interaction, "text");
    if (value === null) {
        await interaction.reply({
            content: "Matador no devolvió el campo de texto esperado. No se cambió nada; inténtalo de nuevo.",
            ephemeral: true
        }).catch(() => {});
        return true;
    }

    clearTimeout(pending.timeout);
    pendingMatadorInputs.delete(formId);

    const trimmed = value.trim();
    if (trimmed.toLocaleLowerCase("es") === "cancelar") {
        pending.resolve(null);
    } else if (trimmed.toLocaleLowerCase("es") === "limpiar") {
        pending.resolve("");
    } else if (trimmed.length > pending.maxLength) {
        pending.resolve(null);
        await interaction.reply({
            content: "El texto supera el límite de " + pending.maxLength + " caracteres. No se guardaron los cambios.",
            ephemeral: true
        }).catch(() => {});
        return true;
    } else {
        pending.resolve(value);
    }

    await interaction.reply({
        content: "Respuesta recibida. Puedes continuar editando en el panel de Bixie.",
        ephemeral: true
    }).catch(error => {
        logger.warn("[BIXIE][MATADOR][FORMS] Could not confirm form submission:", error?.message || error);
    });
    return true;
}

export function pendingMatadorDashboardInputCount() {
    return pendingMatadorInputs.size;
}
