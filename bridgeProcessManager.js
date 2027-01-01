import { spawn } from "node:child_process";
import { access, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BIXIE_ROOT = path.dirname(fileURLToPath(import.meta.url));
const BRIDGE_REPOSITORY = "https://github.com/michuucrac-max/bixie-bridge.git";
const BRIDGE_BRANCH = "main";
const DEFAULT_PORT = 10002;
const STARTUP_TIMEOUT_MS = 30_000;
const SHUTDOWN_GRACE_MS = 8_000;

let bridgeProcess = null;
let startPromise = null;
let stopPromise = null;
let restartPromise = null;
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

function getBridgeHome() {
    const configured = String(process.env.BIXIE_BRIDGE_HOME || "").trim();
    const home = path.resolve(configured || path.join(os.tmpdir(), "bixie-bridge"));
    if (isInside(BIXIE_ROOT, home)) {
        throw new Error("BIXIE_BRIDGE_HOME must be outside the Bixie Discord repository.");
    }
    return home;
}

function getBridgePort() {
    const value = Number(process.env.BIXIE_BRIDGE_PORT || DEFAULT_PORT);
    if (!Number.isInteger(value) || value < 1024 || value > 65535) {
        throw new Error("BIXIE_BRIDGE_PORT must be an integer between 1024 and 65535.");
    }
    return value;
}

function isRunning(child = bridgeProcess) {
    return Boolean(child && child.exitCode === null && child.signalCode === null);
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

function runSetupCommand(command, args, { cwd, label, capture = false, env = process.env }) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd,
            env,
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"]
        });
        let stdout = "";
        let stderr = "";
        if (capture) {
            child.stdout?.on("data", chunk => { stdout += chunk.toString("utf8"); });
            child.stderr?.on("data", chunk => { stderr += chunk.toString("utf8"); });
        } else {
            pipeOutput(child.stdout, "[BIXIE][BRIDGE][SETUP] ");
            pipeOutput(child.stderr, "[BIXIE][BRIDGE][SETUP] ");
        }
        child.once("error", error => reject(new Error(label + " could not start: " + error.message)));
        child.once("close", (code, signal) => {
            if (code === 0) {
                resolve(capture ? stdout.trim() : undefined);
                return;
            }
            reject(new Error(
                label + " failed (exit code " + String(code) +
                (signal ? ", signal " + signal : "") +
                (capture && stderr.trim() ? ": " + stderr.trim().slice(0, 500) : "") + ")."
            ));
        });
    });
}

function normaliseRemote(value) {
    return String(value || "").trim().replace(/\.git$/i, "").replace(/\/$/, "");
}

async function runBridgeGit(args, { cwd, label, capture = false }) {
    const token = String(process.env.BIXIE_BRIDGE_GIT_TOKEN || "").trim();
    if (!token) {
        return runSetupCommand("git", args, { cwd, label, capture });
    }

    const askPassPath = path.join(
        os.tmpdir(),
        "bixie-bridge-git-askpass-" + process.pid + "-" + Date.now() + ".sh"
    );
    const askPassScript = [
        "#!/bin/sh",
        "case \"$1\" in",
        "  *Username*) printf '%s\\n' 'x-access-token' ;;",
        "  *) printf '%s\\n' \"$BIXIE_BRIDGE_GIT_TOKEN\" ;;",
        "esac",
        ""
    ].join("\n");
    await writeFile(askPassPath, askPassScript, { flag: "wx", mode: 0o700 });
    try {
        return await runSetupCommand("git", args, {
            cwd,
            label,
            capture,
            env: {
                ...process.env,
                GIT_ASKPASS: askPassPath,
                GIT_TERMINAL_PROMPT: "0"
            }
        });
    } finally {
        await rm(askPassPath, { force: true });
    }
}

async function prepareBridgeRepository(home) {
    if (await pathExists(home)) {
        if (!await pathExists(path.join(home, ".git"))) {
            throw new Error(
                "BIXIE_BRIDGE_HOME exists but is not the Bixie Bridge Git repository. " +
                "Choose another BIXIE_BRIDGE_HOME or remove that unused directory."
            );
        }
        const origin = await runBridgeGit(
            ["-C", home, "remote", "get-url", "origin"],
            { cwd: home, label: "Bixie Bridge repository identity check", capture: true }
        );
        if (normaliseRemote(origin) !== normaliseRemote(BRIDGE_REPOSITORY)) {
            throw new Error("BIXIE_BRIDGE_HOME points to a different Git repository.");
        }
        await runBridgeGit(
            ["-C", home, "pull", "--ff-only", "origin", BRIDGE_BRANCH],
            { cwd: home, label: "Bixie Bridge repository update" }
        );
    } else {
        await mkdir(path.dirname(home), { recursive: true });
        await runBridgeGit(
            ["clone", "--depth", "1", "--branch", BRIDGE_BRANCH, BRIDGE_REPOSITORY, home],
            { cwd: path.dirname(home), label: "Bixie Bridge repository clone" }
        );
    }

    if (!await pathExists(path.join(home, "web", "server.js"))) {
        throw new Error("The Bixie Bridge checkout does not contain web/server.js.");
    }
    if (!await pathExists(path.join(home, "package.json"))) {
        throw new Error("The Bixie Bridge checkout does not contain package.json.");
    }
}

async function installBridgeDependencies(home) {
    await runSetupCommand(
        "npm",
        ["install", "--omit=dev", "--no-audit", "--no-fund"],
        { cwd: home, label: "Bixie Bridge dependency installation" }
    );
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForBridgeReady(child, port) {
    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    let lastError = null;
    while (Date.now() < deadline) {
        if (!isRunning(child)) {
            throw new Error("Bixie Bridge stopped before its HTTP health check passed.");
        }
        try {
            const response = await fetch("http://127.0.0.1:" + port + "/healthz", {
                signal: AbortSignal.timeout(1500),
                headers: { accept: "application/json" }
            });
            if (response.ok) {
                const payload = await response.json().catch(() => ({}));
                if (payload.service === "bixie-bridge-web" && payload.status === "ok") return;
            }
            lastError = new Error("HTTP " + response.status);
        } catch (error) {
            lastError = error;
        }
        await delay(500);
    }
    throw new Error(
        "Bixie Bridge did not become ready within " + (STARTUP_TIMEOUT_MS / 1000) +
        " seconds" + (lastError?.message ? ": " + lastError.message : ".")
    );
}

export function getBridgeProcessStatus() {
    let port = DEFAULT_PORT;
    let configurationError = null;
    try {
        port = getBridgePort();
    } catch (error) {
        port = null;
        configurationError = error.message;
    }
    try {
        getBridgeHome();
    } catch (error) {
        configurationError = configurationError || error.message;
    }
    return {
        running: isRunning(),
        preparing: Boolean(startPromise),
        stopping: Boolean(stopPromise),
        restarting: Boolean(restartPromise),
        pid: isRunning() ? bridgeProcess.pid || null : null,
        port,
        configurationValid: !configurationError,
        configurationError
    };
}

export function isBridgeProcessRunning() {
    return isRunning();
}

export async function startBridgeProcess() {
    if (applicationShuttingDown) return { status: "shutting-down" };
    if (stopPromise) return { status: "stopping" };
    if (isRunning()) return { status: "already-running" };
    if (startPromise) return { status: "preparing" };

    const port = getBridgePort();
    startPromise = (async () => {
        const home = getBridgeHome();
        if (Number(process.versions.node.split(".")[0]) < 22) {
            throw new Error("Bixie Bridge requires Node.js 22 or newer.");
        }

        await prepareBridgeRepository(home);
        await installBridgeDependencies(home);
        if (applicationShuttingDown) return { status: "shutting-down" };
        if (isRunning()) return { status: "already-running" };

        const childEnvironment = {
            ...process.env,
            HOST: "127.0.0.1",
            PORT: String(port),
            TRUST_PROXY: "1"
        };
        // Repository credentials are only for git clone/pull; never expose them to the web process.
        delete childEnvironment.BIXIE_BRIDGE_GIT_TOKEN;

        const child = spawn(
            process.execPath,
            [path.join(home, "web", "server.js")],
            {
                cwd: home,
                env: childEnvironment,
                windowsHide: true,
                stdio: ["ignore", "pipe", "pipe"]
            }
        );

        bridgeProcess = child;
        pipeOutput(child.stdout, "[BIXIE][BRIDGE] ");
        pipeOutput(child.stderr, "[BIXIE][BRIDGE] ");
        child.once("exit", (code, signal) => {
            console.warn("[BIXIE][BRIDGE] Independent process stopped.", { code, signal });
            if (bridgeProcess === child) bridgeProcess = null;
        });

        await new Promise((resolve, reject) => {
            child.once("spawn", resolve);
            child.once("error", error => {
                if (bridgeProcess === child) bridgeProcess = null;
                reject(error);
            });
        });

        try {
            await waitForBridgeReady(child, port);
        } catch (error) {
            await terminateBridgeChild(child);
            throw error;
        }

        console.info("[BIXIE][BRIDGE] Independent web process is ready on 127.0.0.1:" + port + ".");
        return { status: "started", port };
    })();

    try {
        return await startPromise;
    } finally {
        startPromise = null;
    }
}

async function terminateBridgeChild(child) {
    if (!isRunning(child)) return false;
    const exited = new Promise(resolve => {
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
        }, SHUTDOWN_GRACE_MS);
        graceTimer.unref?.();
        child.once("exit", finish);
    });
    child.kill("SIGTERM");
    await exited;
    if (bridgeProcess === child) bridgeProcess = null;
    return true;
}

export async function stopBridgeProcess({ shutdown = false } = {}) {
    if (shutdown) applicationShuttingDown = true;
    if (stopPromise) return await stopPromise;

    stopPromise = (async () => {
        if (startPromise) {
            try {
                await startPromise;
            } catch (error) {
                console.warn("[BIXIE][BRIDGE] Start failed before stop:", error.message);
            }
        }
        const child = bridgeProcess;
        if (!isRunning(child)) {
            bridgeProcess = null;
            return { status: "not-running" };
        }
        await terminateBridgeChild(child);
        console.info("[BIXIE][BRIDGE] Independent web process stopped.");
        return { status: "stopped" };
    })();

    try {
        return await stopPromise;
    } finally {
        stopPromise = null;
    }
}

export async function restartBridgeProcess() {
    if (applicationShuttingDown) return { status: "shutting-down" };
    if (restartPromise) return { status: "restarting" };

    restartPromise = (async () => {
        await stopBridgeProcess();
        if (applicationShuttingDown) return { status: "shutting-down" };

        const result = await startBridgeProcess();
        if (result.status === "started") {
            console.info("[BIXIE][BRIDGE] Independent web process restarted and passed its health check.");
            return { ...result, status: "restarted" };
        }
        return result;
    })();

    try {
        return await restartPromise;
    } finally {
        restartPromise = null;
    }
}
