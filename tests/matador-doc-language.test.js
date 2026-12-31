import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { readFile } from "node:fs/promises";

const webRoot = path.resolve(process.env.BIXIE_WEB_HOME || "web");
const readWeb = file => readFile(path.join(webRoot, file), "utf8");
const readDiscord = file => readFile(new URL("../" + file, import.meta.url), "utf8");

test("Matador documentation and the separate Bixie Matator reference stay in Bixie Web and British English", async () => {
    const [page, pageScript, developers, sdk, setup, bixieDoc, externalReference, matatorExamples, bridgeGuide, legalPage, projectsPage, pythonExample, nodeExample, globalNav, portal, entry, environment, matatorControls, processManager] = await Promise.all([
        readWeb("public/matador-docs.html"),
        readWeb("public/matador-docs.js"),
        readWeb("docs/MATADOR_DEVELOPERS.md"),
        readWeb("docs/MATADOR_SDK_REFERENCE.md"),
        readWeb("docs/MATADOR_SETUP.md"),
        readWeb("docs/BIXIE_MATATOR.md"),
        readWeb("docs/MATADOR_EXTERNAL_REFERENCE.md"),
        readWeb("docs/MATADOR_EXAMPLES.md"),
        readWeb("docs/MATADOR_BIXIE_BRIDGE.md"),
        readWeb("public/legal.html"),
        readWeb("public/projects.html"),
        readWeb("docs/examples/python-bot.py"),
        readWeb("docs/examples/node-bot.mjs"),
        readWeb("public/global-nav.js"),
        readDiscord("controllers/webPortal.js"),
        readDiscord("index.js"),
        readDiscord(".env.example"),
        readDiscord("controllers/matatorControls.js"),
        readDiscord("matatorProcessManager.js"),
    ]);

    assert.ok(page.includes('<html lang="en-GB"'));
    assert.match(page, /Independent community reference · Unofficial/);
    assert.ok(page.includes('/site-minimal.css?v=0.62.0'), "The Matador docs shared stylesheet must use the current cache version.");
    assert.match(page, /A server member calling either one official does not create an affiliation/);
    assert.doesNotMatch(page, /Official Matador developer documentation|published as official Matador developer documentation/i);
    assert.ok(page.includes('data-doc="bixie"'));
    assert.ok(pageScript.includes('bixie: { title: "Bixie Matator"'));
    assert.ok(page.includes('data-doc="reference"'));
    assert.ok(pageScript.includes('reference: { title: "External references"'));
    assert.ok(page.includes('data-doc="examples"'));
    assert.ok(pageScript.includes('examples: { title: "Command examples"'));
    assert.ok(page.includes('data-doc="bridge"'));
    assert.ok(page.includes('matador-docs.js?v=0.67.0'));
    assert.ok(page.includes('matador-docs.css?v=0.67.0'));
    assert.match(pageScript, /button\.dataset\.tocTarget/);
    assert.match(pageScript, /function scrollToHeading/);
    assert.match(pageScript, /button\.addEventListener\("click"/);
    assert.match(pageScript, /heading\.scrollIntoView\(/);
    assert.match(bridgeGuide, /Current 0\.4\.0 capabilities/);
    assert.match(bridgeGuide, /File and attachment transfer/);
    assert.match(bridgeGuide, /Recommended migration checklist/);
    assert.match(bridgeGuide, /Runtime feature matrix/);
    assert.ok(!page.includes("github.com") && !bridgeGuide.includes("github.com"), "Visible Matador documentation must not link to GitHub.");
    assert.ok(!pageScript.includes('href: "https://github.com/'), "The navigation script must not emit GitHub destinations.");
    assert.match(pageScript, /window\.addEventListener\("popstate"/);
    assert.match(pageScript, /scrollToContent/);
    assert.match(pageScript, /data-doc-anchor/);
    assert.ok(pageScript.includes('bridge: { title: "Bixie Bridge"'));
    assert.ok(globalNav.includes('if (!document.documentElement.lang) document.documentElement.lang = "es";'));
    assert.equal(
        globalNav.split("\n").some(line => line.trim() === 'document.documentElement.lang = "es";'),
        false,
        "Shared navigation must not overwrite a page's declared language."
    );

    assert.match(developers, /independent, community-maintained reference/i);
    assert.match(sdk, /not an official Matador publication/i);
    assert.match(sdk, /POST \/interactions\/\{interaction_id\}\/\{token\}/);
    assert.match(sdk, /five seconds/);
    assert.match(sdk, /15 minutes/);
    assert.match(sdk, /wait_for_interaction/);
    assert.match(sdk, /app_id/);
    assert.match(sdk, /permissions/);
    assert.match(sdk, /every field in a form must be filled in/i);
    assert.match(externalReference, /https:\/\/matador\.bjarnos\.dev\/api\/#\/interactions/);
    assert.match(setup, /not an official Matador publication/i);
    assert.match([developers, sdk, setup].join("\n"), /not.*endorsed.*Matador/i);
    assert.doesNotMatch([page, developers, sdk, setup].join("\n"), /Official Matador developer documentation|official Matador developer reference|official Matador setup guide/i);

    for (const source of [developers, sdk, setup, pythonExample, nodeExample]) {
        assert.doesNotMatch(source, /Bixie|bixie|michuucrac-max\/molly/i);
        assert.doesNotMatch(source, /[áéíóúñ¿¡]/i);
        assert.doesNotMatch(source, /\b(?:pendiente|servidores conectados|actualizar estado|última sincronización|catálogo de comandos|no se pudo|comprobando el servidor|miembros|canales privados|tu voto fue|has seleccionado|selecciona una opción|gracias por tu respuesta)\b/i);
    }

    assert.ok(bixieDoc.includes("Bixie Matator: implementation and operations"));
    assert.ok(bixieDoc.includes("PyPI now lists `matador-chat 0.6.0`"));
    assert.match(bixieDoc, /not made, published, approved, endorsed, operated or supported by Matador/i);
    assert.match(bixieDoc, /member cannot confer official status/i);
    assert.match(externalReference, /OpenAPI specification/);
    assert.match(externalReference, /matador-chat>=0\.5\.0,<0\.6\.0/);
    assert.match(sdk, /PyPI lists \*\*0\.6\.0\*\*/);
    assert.match(sdk, /cache\.server_of/);
    assert.match(sdk, /cache\.family/);
    assert.match(sdk, /cache\.permissions/);
    assert.match(sdk, /cache\.allowed/);
    assert.match(sdk, /cache\.rank/);
    assert.match(sdk, /cache\.voice/);
    assert.match(sdk, /optional `before` parameter/i);
    assert.match(sdk, /do not evaluate channel permission overwrites/i);
    assert.match(sdk, /OAuthApp/);
    assert.match(sdk, /servers\.join/);
    assert.match(sdk, /openid/);
    assert.match(sdk, /does not verify its signature/i);
    assert.match(sdk, /single-use/);
    assert.match(sdk, /matador-chat\[voice\]/);
    assert.match(sdk, /FFmpeg/);
    assert.match(sdk, /cannot hear other participants yet/i);
    assert.match(reference, /130 shared by bots and users/);
    assert.match(reference, /4 OAuth-app and 3 webhook endpoints/);

    assert.match(sdk, /only routes with a documented `Does` entry/);
    assert.match(sdk, /matador\.chat\/api\/v1/);
    assert.match(sdk, /wss:\/\/matador\.chat\/api\/v1\/gateway/);
    assert.match(reference, /0\.6\.0/);
    assert.match(reference, /31 December 2026/);
    assert.match(reference, /generated by the library maintainer/i);
    assert.match(developers, /1,000 bot requests per 20 seconds/);
    assert.match(developers, /Retry-After/);
    assert.match(setup, /python -m pip install matador-chat/);
    assert.match(setup, /BOT_TOKEN.*MATADOR_TOKEN/s);

    assert.match(externalReference, /unofficial|not an official/i);
    assert.match(matatorExamples, /Meaning in Spanish/);
    assert.match(matatorExamples, /command names such as `\/role-create` and `\/role-assign` are fixed identifiers/i);
    assert.match(matatorExamples, /Crear un rol/);
    assert.match(matatorExamples, /confirm:true/);
    assert.match(matatorExamples, /expires after ten minutes/);
    assert.match(matatorExamples, /b;ejecutar matator/);
    assert.match(matatorExamples, /member cannot confer official status|member calling either project official/i);
    assert.match(bridgeGuide, /standalone toolkit/i);
    assert.match(bridgeGuide, /BIXIE_BRIDGE_TARGET=matador/);
    assert.match(bridgeGuide, /MATADOR_BOT_TOKEN/);
    assert.match(bridgeGuide, /--apply/);
    assert.match(bridgeGuide, /early alpha/i);
    assert.match(bridgeGuide, /python -m pip install "\.\.\/bixie-bridge\[matador\]"/);
    assert.match(bridgeGuide, /Minimal JavaScript event-router example/);
    assert.match(bridgeGuide, /Minimal Python event-router example/);
    assert.match(bridgeGuide, /Minimal JavaScript event-router example/);
    assert.match(bridgeGuide, /Minimal Python event-router example/);
    assert.match(bridgeGuide, /Troubleshooting/);
    for (const url of [
        "https://pypi.org/project/matador-chat/",
        "https://matador.bjarnos.dev/",
        "https://matador.bjarnos.dev/api/",
        "https://matador.bjarnos.dev/api/openapi.json",
        "http://matador.chat/i/python"
    ]) assert.ok(externalReference.includes(url), `Missing external reference: ${url}`);
    assert.ok(bixieDoc.includes("b;ejecutar matator"));
    assert.ok(bixieDoc.includes("b;reload matator"));
    assert.ok(bixieDoc.includes("b;apagar matator"));
    assert.ok(bixieDoc.includes("`/import`"));
    assert.ok(bixieDoc.includes("127.0.0.1"));
    assert.ok(bixieDoc.includes("ten minutes"));
    assert.ok(bixieDoc.includes("8244240"));
    assert.doesNotMatch(bixieDoc, /[áéíóúñ¿¡]/i);

    assert.match(pythonExample, /Your vote was:/);
    assert.doesNotMatch(pythonExample, /Tu voto fue:/i);

    const allDocumentation = [page, pageScript, developers, sdk, setup, bixieDoc, externalReference, matatorExamples, bridgeGuide, pythonExample, nodeExample].join("\n");
    assert.match(allDocumentation, /Theo/);
    assert.match(allDocumentation, /XD thats Me :3/);
    assert.match(sdk, /Unmapped — no confirmed name/);
    assert.match(sdk, /contains_only_safe_permissions/);
    assert.match(sdk, /SAFE/);

    assert.ok(portal.includes('bixie: path.join(docsRoot, "BIXIE_MATATOR.md")'));
    assert.ok(portal.includes('reference: path.join(docsRoot, "MATADOR_EXTERNAL_REFERENCE.md")'));
    assert.ok(portal.includes('examples: path.join(docsRoot, "MATADOR_EXAMPLES.md")'));
    assert.ok(portal.includes('bridge: path.join(docsRoot, "MATADOR_BIXIE_BRIDGE.md")'));
    assert.ok(portal.includes('["guide", "sdk", "setup", "bixie", "reference", "examples", "bridge"].includes'));
    assert.ok(portal.includes('app.get("/matador-docs/source/:document"'));
    assert.doesNotMatch(portal, /\/api\/matador\/status|matadorRuntime/);
    assert.ok(portal.includes('app.get("/legal"'));
    assert.ok(portal.includes('app.get("/projects"'));
    assert.doesNotMatch(legalPage + projectsPage, /github\\.com/i);
    for (const publicPage of [legalPage, projectsPage]) {
        assert.match(publicPage, /\/seasonal\.css\?v=0\.63\.0/);
        assert.match(publicPage, /\/seasonal\.js\?v=0\.63\.0/);
    }
    assert.match(legalPage, /Avisos legales y licencias/);
    assert.match(projectsPage, /Bixie Bridge/);
    assert.match(projectsPage, /Bixie Commands/);

    assert.ok(entry.includes("controllers/matatorControls.js"));
    assert.match(matatorControls, /isBixieDeveloper/);
    assert.match(matatorControls, /startMatatorProcess/);
    assert.match(matatorControls, /reloadMatatorProcess/);
    assert.match(matatorControls, /stopMatatorProcess/);
    assert.ok(processManager.includes("bixie-matator.git"));
    assert.ok(
        ![entry, matatorControls].join("\n").includes("matador-chat") &&
        ![entry, matatorControls].join("\n").includes('from "matador"'),
        "Discord must control the independent Matator process without importing the Matador SDK."
    );
    assert.match(environment, /MATADOR_TOKEN=/);
    assert.match(environment, /MATADOR_TEST_SERVER_ID=/);
    assert.match(environment, /MATADOR_ALLOW_GLOBAL_COMMANDS=false/);
    assert.match(environment, /MATATOR_HOME=/);
    assert.match(environment, /MATATOR_PYTHON=/);
    assert.doesNotMatch(environment, /MATADOR_URL/);
});

    assert.match(developers, /Retry-After/);
    assert.match(setup, /python -m pip install matador-chat/);
    assert.match(setup, /BOT_TOKEN.*MATADOR_TOKEN/s);

    assert.match(externalReference, /unofficial|not an official/i);
    assert.match(matatorExamples, /Meaning in Spanish/);
    assert.match(matatorExamples, /command names such as `\/role-create` and `\/role-assign` are fixed identifiers/i);
    assert.match(matatorExamples, /Crear un rol/);
    assert.match(matatorExamples, /confirm:true/);
    assert.match(matatorExamples, /expires after ten minutes/);
    assert.match(matatorExamples, /b;ejecutar matator/);
    assert.match(matatorExamples, /member cannot confer official status|member calling either project official/i);
    assert.match(bridgeGuide, /standalone toolkit/i);
    assert.match(bridgeGuide, /BIXIE_BRIDGE_TARGET=matador/);
    assert.match(bridgeGuide, /MATADOR_BOT_TOKEN/);
    assert.match(bridgeGuide, /--apply/);
    assert.match(bridgeGuide, /early alpha/i);
    assert.match(bridgeGuide, /python -m pip install "\.\.\/bixie-bridge\[matador\]"/);
    assert.match(bridgeGuide, /Minimal JavaScript event-router example/);
    assert.match(bridgeGuide, /Minimal Python event-router example/);
    assert.match(bridgeGuide, /Minimal JavaScript event-router example/);
    assert.match(bridgeGuide, /Minimal Python event-router example/);
    assert.match(bridgeGuide, /Troubleshooting/);
    for (const url of [
        "https://pypi.org/project/matador-chat/",
        "https://matador.bjarnos.dev/",
        "https://matador.bjarnos.dev/api/",
        "https://matador.bjarnos.dev/api/openapi.json",
        "http://matador.chat/i/python"
    ]) assert.ok(externalReference.includes(url), `Missing external reference: ${url}`);
    assert.ok(bixieDoc.includes("b;ejecutar matator"));
    assert.ok(bixieDoc.includes("b;reload matator"));
    assert.ok(bixieDoc.includes("b;apagar matator"));
    assert.ok(bixieDoc.includes("`/import`"));
    assert.ok(bixieDoc.includes("127.0.0.1"));
    assert.ok(bixieDoc.includes("ten minutes"));
    assert.ok(bixieDoc.includes("8244240"));
    assert.doesNotMatch(bixieDoc, /[áéíóúñ¿¡]/i);

    assert.match(pythonExample, /Your vote was:/);
    assert.doesNotMatch(pythonExample, /Tu voto fue:/i);

    const allDocumentation = [page, pageScript, developers, sdk, setup, bixieDoc, externalReference, matatorExamples, bridgeGuide, pythonExample, nodeExample].join("\n");
    assert.match(allDocumentation, /Theo/);
    assert.match(allDocumentation, /XD thats Me :3/);
    assert.match(sdk, /Unmapped — no confirmed name/);
    assert.match(sdk, /contains_only_safe_permissions/);
    assert.match(sdk, /SAFE/);

    assert.ok(portal.includes('bixie: path.join(docsRoot, "BIXIE_MATATOR.md")'));
    assert.ok(portal.includes('reference: path.join(docsRoot, "MATADOR_EXTERNAL_REFERENCE.md")'));
    assert.ok(portal.includes('examples: path.join(docsRoot, "MATADOR_EXAMPLES.md")'));
    assert.ok(portal.includes('bridge: path.join(docsRoot, "MATADOR_BIXIE_BRIDGE.md")'));
    assert.ok(portal.includes('["guide", "sdk", "setup", "bixie", "reference", "examples", "bridge"].includes'));
    assert.ok(portal.includes('app.get("/matador-docs/source/:document"'));
    assert.doesNotMatch(portal, /\/api\/matador\/status|matadorRuntime/);
    assert.ok(portal.includes('app.get("/legal"'));
    assert.ok(portal.includes('app.get("/projects"'));
    assert.doesNotMatch(legalPage + projectsPage, /github\\.com/i);
    for (const publicPage of [legalPage, projectsPage]) {
        assert.match(publicPage, /\/seasonal\.css\?v=0\.63\.0/);
        assert.match(publicPage, /\/seasonal\.js\?v=0\.63\.0/);
    }
    assert.match(legalPage, /Avisos legales y licencias/);
    assert.match(projectsPage, /Bixie Bridge/);
    assert.match(projectsPage, /Bixie Commands/);

    assert.ok(entry.includes("controllers/matatorControls.js"));
    assert.match(matatorControls, /isBixieDeveloper/);
    assert.match(matatorControls, /startMatatorProcess/);
    assert.match(matatorControls, /reloadMatatorProcess/);
    assert.match(matatorControls, /stopMatatorProcess/);
    assert.ok(processManager.includes("bixie-matator.git"));
    assert.ok(
        ![entry, matatorControls].join("\n").includes("matador-chat") &&
        ![entry, matatorControls].join("\n").includes('from "matador"'),
        "Discord must control the independent Matator process without importing the Matador SDK."
    );
    assert.match(environment, /MATADOR_TOKEN=/);
    assert.match(environment, /MATADOR_TEST_SERVER_ID=/);
    assert.match(environment, /MATADOR_ALLOW_GLOBAL_COMMANDS=false/);
    assert.match(environment, /MATATOR_HOME=/);
    assert.match(environment, /MATATOR_PYTHON=/);
    assert.doesNotMatch(environment, /MATADOR_URL/);
});
