import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);

test("Bixie starts the web repository update without blocking the main listener", async () => {
    const source = await readFile(new URL("index.js", root), "utf8");
    const webStart = source.indexOf('void startBixieWeb({ allowCachedOnError: true })');
    const listenerStart = source.indexOf("setRuntimeHttpHandler(app)");
    const ensureListener = source.indexOf("await ensureRuntimeHttpListening(PORT, \"0.0.0.0\")");
    const discordLogin = source.indexOf("client.login(TOKEN).catch(");
    const localBridgeStart = source.indexOf('startOptionalLocalBridge("Matator Discord import"');

    assert.notEqual(webStart, -1, "Bixie Web startup must be handled as a background task");
    assert.notEqual(listenerStart, -1, "Express must mount on the shared HTTP listener");
    assert.notEqual(ensureListener, -1, "The main module must reuse the early listener");
    assert.notEqual(discordLogin, -1, "Discord login failures must be handled");
    assert.notEqual(localBridgeStart, -1, "Optional Matator bridges must be initialized");
    assert.ok(webStart < listenerStart, "Web preparation may be scheduled before routes finish mounting");
    assert.ok(listenerStart < localBridgeStart, "Express must mount before optional local bridges are initialized");
    assert.ok(listenerStart < ensureListener, "Express handler must be installed before the listener handoff completes");
    assert.ok(ensureListener < localBridgeStart, "The shared listener must be ready before optional local bridges");
    assert.ok(source.includes("timeoutMs = 3_000"), "Optional local integrations must have a startup timeout");
    assert.ok(listenerStart < discordLogin, "HTTP must start before the Discord Gateway login");
    assert.doesNotMatch(source.slice(webStart, listenerStart), /await startBixieWeb/);
});

test("npm start uses a launcher that reports module-load failures before importing index.js", async () => {
    const pkg = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
    const launcher = await readFile(new URL("launcher.js", root), "utf8");

    assert.equal(pkg.scripts.start, "node launcher.js");
    assert.equal(pkg.scripts.dev, "nodemon launcher.js");
    assert.match(launcher, /\[BIXIE\]\[BOOT\] Launcher iniciado/);
    assert.match(launcher, /await import\("\.\/index\.js"\)/);
    assert.match(launcher, /No se pudo cargar index\.js/);
});

test("Discord-primary boot does not await optional PostgreSQL initialization during module evaluation", async () => {
    const database = await readFile(new URL("database.js", root), "utf8");
    assert.match(database, /if \(storageBackend\(\) === "postgres"\) \{[\s\S]*?await initializeDatabase\(\)/);
    assert.match(database, /void initializeDatabase\(\)\.catch/);
    assert.match(database, /let databaseInitializationPromise = null/);
    const inFlightGuard = database.indexOf("if (databaseInitializationPromise) return databaseInitializationPromise;");
    const readyGuard = database.indexOf("if (ready && pool) return true;");
    assert.ok(inFlightGuard >= 0 && inFlightGuard < readyGuard, "Callers must join initialization before checking the ready flag");
});

test("Discord-ready initialization isolates feature failures and records startup duration", async () => {
    const source = await readFile(new URL("index.js", root), "utf8");
    assert.match(source, /async function runBixieStartupStep\(label, operation\)/);
    assert.match(source, /Paso falló; se continuará con las demás funciones/);
    assert.match(source, /runBixieStartupStep\("TTS", \(\) => initializeTts\(readyClient\)\)/);
    assert.match(source, /runBixieStartupStep\("registro del dashboard y comandos"/);
    assert.match(source, /runBixieStartupStep\("seguimiento de participación"/);
    assert.match(source, /Secuencia de inicialización finalizada/);
    assert.match(source, /Error inesperado en el coordinador de arranque/);
});

test("launcher reports stalled imports and fatal uncaught exceptions", async () => {
    const launcher = await readFile(new URL("launcher.js", root), "utf8");
    assert.match(launcher, /uncaughtExceptionMonitor/);
    assert.match(launcher, /La carga del módulo principal continúa/);
    assert.match(launcher, /Módulo principal cargado/);
    assert.match(launcher, /clearInterval\(bootHeartbeat\)/);
});
