import test from "node:test";
import assert from "node:assert/strict";
import { translateBixieCopy, translateBixiePayload } from "../bixieCopy.js";

test("returns Spanish Bixie copy when a handler appends a dynamic value", () => {
    assert.equal(
        translateBixieCopy("That form could not be found. ID: 42"),
        "No encontré ese formulario. ID: 42"
    );
});

test("translates dynamic English feedback into Spanish after an emoji prefix", () => {
    assert.equal(
        translateBixieCopy("⚠️ I could not save the file: Disk full"),
        "⚠️ No pude guardar el archivo: Disk full"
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
    assert.equal(result.content, "No encontré ese formulario. ID: 42");
    assert.equal(result.customText, customText);
    assert.equal(result.custom_id, componentId);
    assert.equal(result.value, value);
});
