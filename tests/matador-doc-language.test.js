import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("Matador reference remains standalone documentation in British English", async () => {
    const [page, pageScript, developers, sdk, setup, pythonExample, nodeExample, globalNav, portal, entry, environment] = await Promise.all([
        read("web/public/matador-docs.html"),
        read("web/public/matador-docs.js"),
        read("MATADOR_DEVELOPERS.md"),
        read("MATADOR_SDK_REFERENCE.md"),
        read("MATADOR_SETUP.md"),
        read("examples/matador/python-bot.py"),
        read("examples/matador/node-bot.mjs"),
        read("web/public/global-nav.js"),
        read("web/portal.js"),
        read("index.js"),
        read(".env.example")
    ]);

    assert.match(page, /<html lang="en-GB"/);
    assert.match(globalNav, /if \(!document\.documentElement\.lang\) document\.documentElement\.lang = "es";/);
    assert.doesNotMatch(globalNav, /^\s*document\.documentElement\.lang\s*=\s*"es";/m,
        "Shared navigation must not overwrite a page's declared language.");
    assert.match(page, /Independent developer reference/);
    assert.match(page, /Matador developer documentation/);
    assert.doesNotMatch(page, /Bixie|michuucrac-max\/molly|language-preferences\.js/i);
    assert.doesNotMatch(pageScript, /michuucrac-max\/molly|Bixie/i);

    for (const source of [developers, sdk, setup, pythonExample, nodeExample]) {
        assert.doesNotMatch(source, /Bixie|bixie|michuucrac-max\/molly/i);
        assert.doesNotMatch(source, /[áéíóúñ¿¡]/i);
        assert.doesNotMatch(source, /\b(?:pendiente|servidores conectados|actualizar estado|última sincronización|catálogo de comandos|no se pudo|comprobando el servidor|miembros|canales privados|tu voto fue|has seleccionado|selecciona una opción|gracias por tu respuesta)\b/i);
    }
    assert.match(pythonExample, /Your vote was:/);
    assert.doesNotMatch(pythonExample, /Tu voto fue:/i);

    const allDocumentation = [page, pageScript, developers, sdk, setup, pythonExample, nodeExample].join("\n");
    assert.match(allDocumentation, /Theo/);
    assert.match(allDocumentation, /XD thats Me :3/);
    assert.match(sdk, /Unmapped — no confirmed name/);
    assert.match(sdk, /contains_only_safe_permissions/);
    assert.match(sdk, /SAFE/);

    assert.match(portal, /app\.get\("\/matador"[\s\S]*?sendFile\("matador-docs\.html"/);
    assert.doesNotMatch(portal, /\/api\/matador\/status|matadorRuntime/);
    assert.doesNotMatch(entry, /matador/i);
    assert.doesNotMatch(environment, /MATADOR_TOKEN|MATADOR_APP_ID|MATADOR_URL/);
});
