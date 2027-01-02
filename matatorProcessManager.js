import { spawn } from "node:child_process";
import { access, cp, mkdir, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getMatatorDiscordImportBridgeEnvironment } from "./controllers/matatorDiscordImportBridge.js";
import { getMatatorRelayBridgeEnvironment } from "./controllers/matatorRelayBridge.js";
import { getBixieDeveloperIds } from "./bixieDevelopers.js";
import { BIXIE_IMAGE_ASSETS, BIXIE_IMAGE_CHANNEL_ID, resolveDiscordAttachmentUrlById } from "./discordImageAssets.js";

const BIXIE_ROOT = path.dirname(fileURLToPath(import.meta.url));
const MATATOR_REPOSITORY = "https://github.com/michuucrac-max/bixie-matator.git";
const MATATOR_BRANCH = "main";

let matatorProcess = null;
let matatorDiscordClient = null;
let startPromise = null;
let stopPromise = null;
let reloadPromise = null;
let applicationShuttingDown = false;

function isInside(parent, candidate) {
    const relative = path.relative(parent, candidate);
    return relative === "" ||
        (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative));
}

async function pathExists(target) {
    try {
        await access(target);
        return true;
    } catch {
        return false;
    }
}

function pipeOutput(stream, label) {
    if (!stream) return;
    let pending = "";
    stream.on("data", chunk => {
        pending += chunk.toString("utf8");
        const lines = pending.split(/\r?\n/);
        pending = lines.pop() || "";
        for (const line of lines) {
            if (line.trim()) console.log(label + line.slice(0, 900));
        }
    });
    stream.on("end", () => {
        if (pending.trim()) console.log(label + pending.slice(0, 900));
        pending = "";
    });
}

function runSetupCommand(command, args, { cwd, label }) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd,
            env: process.env,
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"]
        });

        pipeOutput(child.stdout, "[BIXIE][MATATOR][SETUP] ");
        pipeOutput(child.stderr, "[BIXIE][MATATOR][SETUP] ");

        child.once("error", error => {
            reject(new Error(label + " could not start: " + error.message));
        });

        child.once("close", (code, signal) => {
            if (code === 0) {
                resolve();
                return;
            }
            reject(new Error(
                label + " failed (exit code " + String(code) +
                (signal ? ", signal " + signal : "") + ")."
            ));
        });
    });
}

function readCommandOutput(command, args, { cwd, label }) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd,
            env: process.env,
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"]
        });
        let stdout = "";
        let stderr = "";

        child.stdout?.on("data", chunk => { stdout += chunk.toString("utf8"); });
        child.stderr?.on("data", chunk => { stderr += chunk.toString("utf8"); });
        child.once("error", error => {
            reject(new Error(label + " could not start: " + error.message));
        });
        child.once("close", (code, signal) => {
            if (code === 0) {
                resolve(stdout.trim());
                return;
            }
            reject(new Error(
                label + " failed (exit code " + String(code) +
                (signal ? ", signal " + signal : "") +
                (stderr.trim() ? ": " + stderr.trim().slice(0, 500) : "") + ")."
            ));
        });
    });
}

function getMatatorHome() {
    const configured = String(process.env.MATATOR_HOME || "").trim();
    const home = path.resolve(
        configured || path.join(os.tmpdir(), "bixie-matator")
    );

    if (isInside(BIXIE_ROOT, home)) {
        throw new Error(
            "MATATOR_HOME must be outside the Bixie Discord repository."
        );
    }

    return home;
}

export function getMatatorStateHome() {
    const configured = String(process.env.BIXIE_MATATOR_STATE_HOME || "").trim();
    const home = path.resolve(
        configured || path.join(BIXIE_ROOT, ".matator-data")
    );
    const repositoryHome = getMatatorHome();

    if (isInside(repositoryHome, home) || isInside(home, repositoryHome)) {
        throw new Error(
            "BIXIE_MATATOR_STATE_HOME must be separate from the Matator repository checkout."
        );
    }

    return home;
}

export async function migrateMatatorState(repositoryHome, stateHome) {
    const sourceState = path.join(path.resolve(repositoryHome), ".state");
    const destinationState = path.join(path.resolve(stateHome), ".state");
    const marker = path.join(path.resolve(stateHome), ".legacy-matator-state-migrated-v1");

    if (path.resolve(sourceState) === path.resolve(destinationState)) return false;
    if (await pathExists(marker)) return false;

    await mkdir(path.resolve(stateHome), { recursive: true });
    let migrated = false;
    if (await pathExists(sourceState)) {
        await mkdir(destinationState, { recursive: true });
        // Copy only missing files: an existing persistent value always wins.
        // Keep the old .state folder intact as a rollback snapshot.
        await cp(sourceState, destinationState, {
            recursive: true,
            force: false,
            errorOnExist: false
        });
        migrated = true;
    }

    const temporaryMarker = marker + ".tmp";
    await rm(temporaryMarker, { force: true });
    await writeFile(
        temporaryMarker,
        JSON.stringify({
            version: 1,
            migrated,
            source: sourceState,
            migratedAt: new Date().toISOString()
        }, null, 2),
        "utf8"
    );
    await rename(temporaryMarker, marker);
    return migrated;
}

function getPythonCommand() {
    return String(process.env.MATATOR_PYTHON || "python3").trim() || "python3";
}

async function getMatatorProfileBannerEnvironment(client) {
    if (!client) {
        console.warn("[BIXIE][MATATOR] Discord is not available to refresh the profile banner; Matator will keep its current banner.");
        return {};
    }

    const attachmentId = String(BIXIE_IMAGE_ASSETS.profileBanner.attachmentId);
    try {
        const sourceUrl = await resolveDiscordAttachmentUrlById(
            client,
            attachmentId,
            { channelId: BIXIE_IMAGE_CHANNEL_ID, maxPages: 20 }
        );
        const parsed = new URL(sourceUrl);
        if (
            parsed.protocol !== "https:" ||
            parsed.hostname !== "cdn.discordapp.com" ||
            !parsed.pathname.includes("/" + attachmentId + "/")
        ) {
            throw new Error("The refreshed profile banner URL did not match Bixie's saved Discord image.");
        }

        const expires = parsed.searchParams.get("ex");
        if (expires && /^[0-9a-f]+$/i.test(expires)) {
            const expiresAt = Number.parseInt(expires, 16) * 1000;
            if (Number.isFinite(expiresAt) && expiresAt <= Date.now() + 60_000) {
                throw new Error("The refreshed Bixie banner attachment URL is expired or about to expire.");
            }
        }

        console.info("[BIXIE][MATATOR] Fresh Discord banner attachment resolved for Matator.");
        return { BIXIE_MATATOR_PROFILE_BANNER_URL: parsed.href };
    } catch (error) {
        console.warn("[BIXIE][MATATOR] Could not resolve a fresh Bixie profile banner:", error?.message || error);
        return {};
    }
}

function checkMatatorConfiguration() {
    if (!String(process.env.MATADOR_TOKEN || "").trim()) {
        throw new Error(
            "Matator is not configured. Add MATADOR_TOKEN to Altare's protected environment variables."
        );
    }

    const testServer = String(process.env.MATADOR_TEST_SERVER_ID || "").trim();
    const allowGlobal = /^(1|true|yes|on)$/i.test(
        String(process.env.MATADOR_ALLOW_GLOBAL_COMMANDS || "").trim()
    );

    if (!testServer && !allowGlobal) {
        throw new Error(
            "Add MATADOR_TEST_SERVER_ID in Altare before starting Matator. "
            + "Global command registration must remain disabled during setup."
        );
    }
}

async function checkPython(pythonCommand) {
    try {
        await runSetupCommand(
            pythonCommand,
            [
                "-c",
                "import sys; print(sys.version.split()[0]); raise SystemExit(0 if sys.version_info >= (3, 11) else 1)"
            ],
            { cwd: BIXIE_ROOT, label: "Python 3.11+ check" }
        );
    } catch (error) {
        throw new Error(
            "Matator requires Python 3.11 or newer. Set MATATOR_PYTHON to a suitable interpreter. "
            + error.message
        );
    }
}

async function prepareRepository(home) {
    if (await pathExists(home)) {
        if (!await pathExists(path.join(home, ".git"))) {
            throw new Error(
                "MATATOR_HOME exists but is not the Bixie Matator Git repository. "
                + "Choose another MATATOR_HOME or remove that unused directory."
            );
        }

        const origin = await readCommandOutput(
            "git",
            ["-C", home, "remote", "get-url", "origin"],
            { cwd: home, label: "Matator repository identity check" }
        );
        const normaliseRemote = value => value.trim().replace(/\.git$/i, "").replace(/\/$/, "");
        if (normaliseRemote(origin) !== normaliseRemote(MATATOR_REPOSITORY)) {
            throw new Error(
                "MATATOR_HOME points to a different Git repository. "
                + "Use a clean directory for the Bixie Matator checkout."
            );
        }

        await runSetupCommand(
            "git",
            ["-C", home, "pull", "--ff-only", "origin", MATATOR_BRANCH],
            { cwd: home, label: "Matator repository update" }
        );
        return;
    }

    await mkdir(path.dirname(home), { recursive: true });
    await runSetupCommand(
        "git",
        [
            "clone",
            "--depth",
            "1",
            "--branch",
            MATATOR_BRANCH,
            MATATOR_REPOSITORY,
            home
        ],
        { cwd: path.dirname(home), label: "Matator repository clone" }
    );
}

const PIP_BOOTSTRAP_URL = "https://bootstrap.pypa.io/pip/pip.pyz";

function getMatatorDependenciesPath(home) {
    return path.join(home, ".python-deps");
}

function getPipBootstrapPath() {
    return path.join(os.tmpdir(), "bixie-matator-pip.pyz");
}

async function ensurePipBootstrap(home, pythonCommand) {
    const pipBootstrapPath = getPipBootstrapPath();
    let valid = false;

    if (await pathExists(pipBootstrapPath)) {
        try {
            await runSetupCommand(
                pythonCommand,
                [pipBootstrapPath, "--version"],
                { cwd: home, label: "Python package installer check" }
            );
            valid = true;
        } catch {
            await rm(pipBootstrapPath, { force: true });
        }
    }

    if (!valid) {
        const temporaryPath = pipBootstrapPath + "." + process.pid + ".tmp";
        await rm(temporaryPath, { force: true });
        try {
            await runSetupCommand(
                "curl",
                [
                    "-fL",
                    "--retry", "3",
                    "--retry-delay", "1",
                    "--connect-timeout", "15",
                    "-o", temporaryPath,
                    PIP_BOOTSTRAP_URL
                ],
                { cwd: home, label: "Python package installer bootstrap" }
            );
            await rename(temporaryPath, pipBootstrapPath);
        } catch (error) {
            await rm(temporaryPath, { force: true });
            throw error;
        }
    }

    return pipBootstrapPath;
}

async function prepareDependencies(home, pythonCommand) {
    const dependenciesPath = getMatatorDependenciesPath(home);
    const pipBootstrapPath = await ensurePipBootstrap(home, pythonCommand);

    // Keep all third-party Python packages inside the Matator checkout.
    // This avoids modifying the Node.js container's system Python packages.
    await rm(dependenciesPath, { recursive: true, force: true });
    await mkdir(dependenciesPath, { recursive: true });

    await runSetupCommand(
        pythonCommand,
        [
            pipBootstrapPath,
            "install",
            "--disable-pip-version-check",
            "--upgrade",
            "--target",
            dependenciesPath,
            "."
        ],
        { cwd: home, label: "Matator dependency installation" }
    );

    return dependenciesPath;
}

function isRunning(child) {
    return Boolean(
        child &&
        child.exitCode === null &&
        child.signalCode === null
    );
}

export function isMatatorProcessRunning() {
    return isRunning(matatorProcess);
}

export async function startMatatorProcess({ duringReload = false, discordClient = null } = {}) {
    if (discordClient) matatorDiscordClient = discordClient;
    if (applicationShuttingDown) return { status: "shutting-down" };
    if (reloadPromise && !duringReload) return { status: "reloading" };
    if (stopPromise) return { status: "stopping" };

    if (isRunning(matatorProcess)) {
        return { status: "already-running" };
    }

    if (startPromise) {
        return { status: "preparing" };
    }

    checkMatatorConfiguration();

    startPromise = (async () => {
        const home = getMatatorHome();
        const stateHome = getMatatorStateHome();
        const pythonCommand = getPythonCommand();

        await checkPython(pythonCommand);
        await prepareRepository(home);
        const dependenciesPath = await prepareDependencies(home, pythonCommand);
        const migratedLegacyState = await migrateMatatorState(home, stateHome);
        console.info("[BIXIE][MATATOR] Persistent per-server data directory is ready.", {
            migratedLegacyState
        });

        if (applicationShuttingDown) return { status: "shutting-down" };

        if (isRunning(matatorProcess)) {
            return { status: "already-running" };
        }

        const profileBannerEnvironment = await getMatatorProfileBannerEnvironment(matatorDiscordClient);
        const childEnvironment = {
            ...process.env,
            MATATOR_PLUGIN_ADMIN_IDS: String(
                process.env.MATATOR_PLUGIN_ADMIN_IDS || getBixieDeveloperIds().join(",")
            ).trim(),
            // Python modules store all Matator .state files beneath MATATOR_HOME.
            // Keep the source checkout in /tmp, but persist runtime data on Altare's
            // Bixie storage volume (or an explicitly configured state path).
            MATATOR_HOME: stateHome,
            BIXIE_MATATOR_STATE_HOME: stateHome,
            ...profileBannerEnvironment,
            // Bixie Matator dashboard is exposed only on its dedicated Altare hostname.
            MATATOR_DASHBOARD_URL: String(
                process.env.MATATOR_DASHBOARD_URL || "https://bixiematator.go.altare.global"
            ).trim(),
            MATATOR_DASHBOARD_HOST: "127.0.0.1",
            MATATOR_DASHBOARD_PORT: String(process.env.MATATOR_DASHBOARD_PORT || "10001").trim(),
            ...getMatatorDiscordImportBridgeEnvironment(),
            ...getMatatorRelayBridgeEnvironment(),
            PYTHONPATH: [
                dependenciesPath,
                process.env.PYTHONPATH || ""
            ].filter(Boolean).join(path.delimiter),
            PYTHONUNBUFFERED: "1"
        };
        if (!profileBannerEnvironment.BIXIE_MATATOR_PROFILE_BANNER_URL) {
            delete childEnvironment.BIXIE_MATATOR_PROFILE_BANNER_URL;
        }

        const child = spawn(
            pythonCommand,
            ["-m", "bixie_matator"],
            {
                cwd: home,
                env: childEnvironment,
                windowsHide: true,
                stdio: ["ignore", "pipe", "pipe"]
            }
        );

        matatorProcess = child;
        pipeOutput(child.stdout, "[MATATOR] ");
        pipeOutput(child.stderr, "[MATATOR] ");

        child.once("exit", (code, signal) => {
            console.warn(
                "[BIXIE][MATATOR] Process stopped.",
                { code, signal }
            );
            if (matatorProcess === child) matatorProcess = null;
        });

        await new Promise((resolve, reject) => {
            child.once("spawn", resolve);
            child.once("error", error => {
                if (matatorProcess === child) matatorProcess = null;
                reject(error);
            });
        });

        console.info("[BIXIE][MATATOR] Independent Matator process launched.");
        return { status: "started" };
    })();

    try {
        return await startPromise;
    } finally {
        startPromise = null;
    }
}

async function terminateMatatorChild(child) {
    if (!isRunning(child)) return false;

    const waitForExit = () => new Promise(resolve => {
        let settled = false;
        const finish = () => {
            if (settled) return;
            settled = true;
            clearTimeout(graceTimer);
            child.removeListener("exit", finish);
            resolve();
        };

        const graceTimer = setTimeout(() => {
            if (isRunning(child)) {
                child.kill("SIGKILL");
                const killTimer = setTimeout(finish, 2000);
                killTimer.unref?.();
            } else {
                finish();
            }
        }, 8000);

        graceTimer.unref?.();
        child.once("exit", finish);
    });

    const exited = waitForExit();
    child.kill("SIGTERM");
    await exited;

    if (matatorProcess === child) matatorProcess = null;
    return true;
}

export async function stopMatatorProcess({ shutdown = false, duringReload = false } = {}) {
    if (shutdown) applicationShuttingDown = true;
    if (reloadPromise && !duringReload && !shutdown) {
        return { status: "reloading" };
    }

    if (stopPromise) return await stopPromise;

    stopPromise = (async () => {
        // Let an in-progress setup finish its final safety check before stopping it.
        if (startPromise) {
            try {
                await startPromise;
            } catch (error) {
                console.warn("[BIXIE][MATATOR] Start failed before stop:", error.message);
            }
        }

        const child = matatorProcess;
        if (!isRunning(child)) {
            matatorProcess = null;
            return { status: "not-running" };
        }

        await terminateMatatorChild(child);
        console.info("[BIXIE][MATATOR] Independent Matator process stopped.");
        return { status: "stopped" };
    })();

    try {
        return await stopPromise;
    } finally {
        stopPromise = null;
    }
}

export async function reloadMatatorProcess({ discordClient = null } = {}) {
    if (discordClient) matatorDiscordClient = discordClient;
    if (applicationShuttingDown) return { status: "shutting-down" };
    if (reloadPromise) return { status: "reloading" };

    reloadPromise = (async () => {
        // Wait for an earlier start attempt, then stop the child before updating files.
        if (startPromise) {
            try {
                await startPromise;
            } catch (error) {
                console.warn("[BIXIE][MATATOR] Previous start failed before reload:", error.message);
            }
        }

        await stopMatatorProcess({ duringReload: true });
        if (applicationShuttingDown) return { status: "shutting-down" };

        // startMatatorProcess performs a fast-forward-only pull from main and
        // refreshes the isolated Python dependencies before launching the child.
        const result = await startMatatorProcess({ duringReload: true });
        if (result.status === "started") return { status: "reloaded" };
        return result;
    })();

    try {
        return await reloadPromise;
    } finally {
        reloadPromise = null;
    }
}
