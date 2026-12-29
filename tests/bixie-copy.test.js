import test from "node:test";
import assert from "node:assert/strict";
import { translateBixieCopy, translateBixiePayload } from "../bixieCopy.js";

test("returns a Spanish Bixie-owned sentence when a handler appends a dynamic value", () => {
    assert.equal(
        translateBixieCopy("No se encontró ese formulario. ID: 42"),
        "That form could not be found. ID: 42"
    );
});

test("translates dynamic English feedback into Spanish after a leading status emoji and a colon", () => {
    assert.equal(
        translateBixieCopy("⚠️ No pude guardar el archivo: Disk full"),
        "⚠️ I could not save the file: Disk full"
    );
});

test("keeps custom content and Matador component identifiers unchanged", () => {
    const customText = "Este es un mensaje escrito por un administrador.";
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
