import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("Matador developer documentation stays in British English", async () => {
    const [docsPage, statusPage, developers, sdk, setup, pythonExample, manifest] = await Promise.all([
        read("web/public/matador-docs.html"),
        read("web/public/matador.html"),
        read("MATADOR_DEVELOPERS.md"),
        read("MATADOR_SDK_REFERENCE.md"),
        read("MATADOR_SETUP.md"),
        read("examples/matador/python-bot.py"),
        read("platforms/matador/command-manifest.json")
    ]);

    assert.match(docsPage, /<html lang="en-GB"/);
    assert.match(statusPage, /<html lang="en-GB"/);
    assert.doesNotMatch(docsPage, /language-preferences\.js/);
    assert.doesNotMatch(statusPage, /language-preferences\.js/);

    const catalogue = JSON.parse(manifest);
    assert.equal(catalogue.language, "en-GB");
    assert.match(catalogue.title, /Matador command catalogue/i);
    for (const section of catalogue.sections) {
        assert.ok(section.title && section.description);
    }

    const allDocumentation = [docsPage, statusPage, developers, sdk, setup, pythonExample].join("\n");
    assert.doesNotMatch(allDocumentation, /[áéíóúñ¿¡]/i);
    assert.doesNotMatch(allDocumentation, /\b(?:pendiente|servidores conectados|actualizar estado|última sincronización|catálogo de comandos|no se pudo|comprobando el servidor|miembros|canales privados)\b/i);
    assert.match(allDocumentation, /Theo/);
    assert.match(allDocumentation, /el pana XD thats Me :3/);
    assert.match(sdk, /Unmapped — no confirmed name/);
    assert.match(sdk, /contains_only_safe_permissions/);
});
