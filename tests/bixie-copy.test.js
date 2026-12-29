import test from "node:test";
import assert from "node:assert/strict";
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
