import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { translateBixieCopy, translateBixiePayload } from "../bixieCopy.js";

test("returns Spanish Bixie copy when a handler appends a dynamic value", () => {
    assert.equal(
        translateBixieCopy("That form could not be found. ID: 42"),
        "No se encontró ese formulario. ID: 42"
    );
});

test("translates a dynamic English prefix into Spanish", () => {
    assert.equal(
        translateBixieCopy("I could not publish the embed: API error"),
        "No pude publicar el embed: API error"
    );
});

test("keeps custom content and Matador component identifiers unchanged", () => {
    const customText = "A message written by an administrator.";
    const componentId = "molly_dash_security_subtarget:captcha:default";
    const value = "captcha:default:verification_roles";
    const result = translateBixiePayload({
        content: "That form could not be found. ID: 42",
        customText,
        custom_id: componentId,
        value
    });
    assert.equal(result.content, "No se encontró ese formulario. ID: 42");
    assert.equal(result.customText, customText);
    assert.equal(result.custom_id, componentId);
    assert.equal(result.value, value);
});

test("translates verification publishing errors and setup guidance into complete Spanish", () => {
    assert.equal(
        translateBixieCopy("No verification panel could be published: missing permissions"),
        "No se pudo publicar el panel de verificación: missing permissions"
    );
    assert.equal(
        translateBixieCopy("Save and enable CAPTCHA with a channel and at least one reward role before publishing the panel."),
        "Guarda y activa CAPTCHA con un canal y al menos un rol de recompensa antes de publicar el panel."
    );
});

test("translates form labels without leaving English copy behind", () => {
    assert.equal(
        translateBixieCopy("Open the interactive panel to manage all forms."),
        "Abre el panel interactivo para administrar todos los formularios."
    );
    assert.equal(translateBixieCopy("Submitted information"), "Información enviada");
});

test("website translation prefers complete Spanish phrases and respects word boundaries", async () => {
    const source = await readFile(new URL("../web/public/language-preferences.js", import.meta.url), "utf8");
    let onReady;
    const document = {
        readyState: "loading",
        documentElement: { dataset: {} },
        body: null,
        addEventListener(event, callback) {
            if (event === "DOMContentLoaded") onReady = callback;
        }
    };
    class FakeMutationObserver {
        constructor() {}
        observe() {}
    }
    const sandbox = {
        document,
        window: {},
        MutationObserver: FakeMutationObserver
    };
    runInNewContext(source, sandbox, { filename: "language-preferences.js" });
    assert.equal(typeof onReady, "function");
    onReady();

    assert.equal(
        sandbox.window.BixieI18n.translate("Select a channel"),
        "Selecciona un canal"
    );
    assert.equal(
        sandbox.window.BixieI18n.translate("Open the interactive panel to manage all forms."),
        "Abre el panel interactivo para administrar todos los formularios."
    );
    assert.equal(sandbox.window.BixieI18n.translate("Username"), "Username");
    assert.equal(
        sandbox.window.BixieI18n.translate("No verification panel could be published: missing permissions"),
        "No se pudo publicar el panel de verificación: missing permissions"
    );
    assert.equal(
        sandbox.window.BixieI18n.translate("Submitted information"),
        "Información enviada"
    );
});
