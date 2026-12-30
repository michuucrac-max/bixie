import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { readFile } from "node:fs/promises";

const webRoot = path.resolve(process.env.BIXIE_WEB_HOME || "web");
const readWeb = file => readFile(path.join(webRoot, file), "utf8");
const readDiscord = file => readFile(new URL("../" + file, import.meta.url), "utf8");

test("Matador documentation and the separate Bixie Matator reference stay in Bixie Web and British English", async () => {
    const [page, pageScript, developers, sdk, setup, bixieDoc, pythonExample, nodeExample, globalNav, portal, entry, environment, matatorControls, processManager] = await Promise.all([
        readWeb("public/matador-docs.html"),
        readWeb("public/matador-docs.js"),
        readWeb("docs/MATADOR_DEVELOPERS.md"),
        readWeb("docs/MATADOR_SDK_REFERENCE.md"),
        readWeb("docs/MATADOR_SETUP.md"),
        readWeb("docs/BIXIE_MATATOR.md"),
        readWeb("docs/examples/python-bot.py"),
        readWeb("docs/examples/node-bot.mjs"),
        readWeb("public/global-nav.js"),
        readDiscord("controllers/webPortal.js"),
        readDiscord("index.js"),
        readDiscord(".env.example"),
        readDiscord("controllers/matatorControls.js"),
        readDiscord("matatorProcessManager.js")
    ]);

    assert.match(page, /<html lang="en-GB"/);
    assert.match(page, /Official documentation/);
    assert.match(page, /Matador developer documentation/);
    assert.match(page, /data-doc="bixie"/);
    assert.doesNotMatch(page, /michuucrac-max\\/molly|language-preferences\\.js/i);
    assert.match(pageScript, /bixie: \\{ title: "Bixie Matator"/);
    assert.doesNotMatch(pageScript, /michuucrac-max\\/molly/i);

    assert.match(globalNav, /if \\(!document\\.documentElement\\.lang\\) document\\.documentElement\\.lang = "es";/);
    assert.doesNotMatch(globalNav, /^\\s*document\\.documentElement\\.lang\\s*=\\s*"es";/m,
        "Shared navigation must not overwrite a page's declared language.");

    assert.match(developers, /official Matador developer documentation/i);
    assert.match(sdk, /official Matador developer reference/i);
    assert.match(setup, /official (?:Matador )?setup guide/i);
    assert.doesNotMatch([developers, sdk, setup].join("\\n"), /independent documentation|not an official Matador publication/i);

    for (const source of [developers, sdk, setup, pythonExample, nodeExample]) {
        assert.doesNotMatch(source, /Bixie|bixie|michuucrac-max\\/molly/i);
        assert.doesNotMatch(source, /[áéíóúñ¿¡]/i);
        assert.doesNotMatch(source, /\\b(?:pendiente|servidores conectados|actualizar estado|última sincronización|catálogo de comandos|no se pudo|comprobando el servidor|miembros|canales privados|tu voto fue|has seleccionado|selecciona una opción|gracias por tu respuesta)\\b/i);
    }

    assert.match(bixieDoc, /Bixie Matator: implementation and operations/);
    assert.match(bixieDoc, /b;ejecutar matator/);
    assert.match(bixieDoc, /b;reload matator/);
    assert.match(bixieDoc, /b;apagar matator/);
    assert.match(bixieDoc, /8244240/);
    assert.doesNotMatch(bixieDoc, /[áéíóúñ¿¡]/i);

    assert.match(pythonExample, /Your vote was:/);
    assert.doesNotMatch(pythonExample, /Tu voto fue:/i);

    const allDocumentation = [page, pageScript, developers, sdk, setup, bixieDoc, pythonExample, nodeExample].join("\\n");
    assert.match(allDocumentation, /Theo/);
    assert.match(allDocumentation, /XD thats Me :3/);
    assert.match(sdk, /Unmapped — no confirmed name/);
    assert.match(sdk, /contains_only_safe_permissions/);
    assert.match(sdk, /SAFE/);

    assert.match(portal, /app\\.get\\("\\/matador"[\\s\\S]*?sendFile\\("matador-docs\\.html"/);
    assert.match(portal, /getBixieWebRoot\\(\\), "docs"/);
    assert.match(portal, /bixie: path\\.join\\(docsRoot, "BIXIE_MATATOR\\.md"\\)/);
    assert.match(portal, /"setup", "bixie"\\].includes/);
    assert.doesNotMatch(portal, /\\/api\\/matador\\/status|matadorRuntime/);

    assert.ok(entry.includes("controllers/matatorControls.js"));
    assert.match(matatorControls, /isBixieDeveloper/);
    assert.match(matatorControls, /startMatatorProcess/);
    assert.match(matatorControls, /reloadMatatorProcess/);
    assert.match(matatorControls, /stopMatatorProcess/);
    assert.ok(processManager.includes("bixie-matator.git"));
    assert.ok(
        ![entry, matatorControls].join("\\n").includes("matador-chat") &&
        ![entry, matatorControls].join("\\n").includes('from "matador"'),
        "Discord must control the independent Matator process without importing the Matador SDK."
    );
    assert.match(environment, /MATADOR_TOKEN=/);
    assert.match(environment, /MATADOR_TEST_SERVER_ID=/);
    assert.match(environment, /MATADOR_ALLOW_GLOBAL_COMMANDS=false/);
    assert.match(environment, /MATATOR_HOME=/);
    assert.match(environment, /MATATOR_PYTHON=/);
    assert.doesNotMatch(environment, /MATADOR_URL/);
});
