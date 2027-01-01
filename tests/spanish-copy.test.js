import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const paths = [
    "index.js",
    "communityFeatures.js",
    "economyFeatures.js",
    "serverToolsFeatures.js",
    "multiServerFeatures.js",
    "socialFeatures.js",
    "controllers/webPortal.js"
];

test("Spanish user-facing copy does not contain the recurring spelling defects", async () => {
    const defectPattern = /\b(?:permieres|acceeres|eeres|suceeres|recureres|ueres|erespechan|avieres)\b/i;
    for (const path of paths) {
        const source = await readFile(new URL("../" + path, import.meta.url), "utf8");
        assert.doesNotMatch(source, defectPattern, path + " contains a known Spanish spelling defect.");
    }
});

test("the GIF and bump replies use the corrected Spanish wording", async () => {
    const source = await readFile(new URL("../index.js", import.meta.url), "utf8");
    assert.ok(source.includes("No pude guardar ese GIF."));
    assert.ok(source.includes("espera a que se confirme el próximo bump."));
    assert.ok(source.includes("Espera la confirmación del servicio de bump"));
});
