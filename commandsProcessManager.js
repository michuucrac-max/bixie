import { spawn } from "node:child_process";
import { access, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BIXIE_ROOT = path.dirname(fileURLToPath(import.meta.url));
const COMMANDS_REPOSITORY = "https://github.com/michuucrac-max/bixie-cmds.git";
const COMMANDS_BRANCH = "main";

let commandsRuntime = null;
let commandsCatalog = null;
let startPromise = null;
let stopPromise = null;
let reloadPromise = null;
let shuttingDown = false;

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

function runCommand(command, args, { cwd, label, capture = false }) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd,
            env: process.env,
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"]
        });
        let stdout = "";
        let stderr = "";

        if (capture) {
            child.stdout?.on("data", chunk => { stdout += chunk.toString("utf8"); });
            child.stderr?.on("data", chunk => { stderr += chunk.toString("utf8"); });
        } else {
            pipeOutput(child.stdout, "[BIXIE][COMMANDS][SETUP] ");
            pipeOutput(child.stderr, "[BIXIE][COMMANDS][SETUP] ");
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

function getCommandsHome() {
    const configured = String(process.env.BIXIE_CMDS_HOME || "").trim();
    const home = path.resolve(configured || path.join(os.tmpdir(), "bixie-cmds"));
    if (isInside(BIXIE_ROOT, home)) {
        throw new Error("BIXIE_CMDS_HOME must be outside the Bixie Discord repository.");
    }
    return home;
}

function normaliseRemote(value) {
    return String(value || "").trim().replace(/\.git$/i, "").replace(/\/$/, "");
}

async function prepareCommandsRepository(home) {
    if (await pathExists(home)) {
        if (!await pathExists(path.join(home, ".git"))) {
            throw new Error("BIXIE_CMDS_HOME exists but is not the Bixie Commands Git repository.");
        }

        const origin = await runCommand(
            "git",
            ["-C", home, "remote", "get-url", "origin"],
            { cwd: home, label: "Commands repository identity check", capture: true }
        );
        if (normaliseRemote(origin) !== normaliseRemote(COMMANDS_REPOSITORY)) {
            throw new Error("BIXIE_CMDS_HOME points to a different Git repository.");
        }

        const branch = await runCommand(
            "git",
            ["-C", home, "branch", "--show-current"],
            { cwd: home, label: "Commands branch check", capture: true }
        );
        if (branch !== COMMANDS_BRANCH) {
            throw new Error("The Bixie Commands checkout must stay on main.");
        }

        await runCommand(
            "git",
            ["-C", home, "pull", "--ff-only", "origin", COMMANDS_BRANCH],
            { cwd: home, label: "Commands repository update" }
        );
        return;
    }

    await mkdir(path.dirname(home), { recursive: true });
    await runCommand(
        "git",
        ["clone", "--depth", "1", "--branch", COMMANDS_BRANCH, COMMANDS_REPOSITORY, home],
        { cwd: path.dirname(home), label: "Commands repository clone" }
    );
}

function isRunning(runtime) {
    const child = runtime?.child;
    return Boolean(child && child.exitCode === null && child.signalCode === null);
}

function startWorker(home) {
    return new Promise((resolve, reject) => {
        const child = spawn(
            process.execPath,
            [path.join(home, "src", "worker.js")],
            {
                cwd: home,
                env: { ...process.env, NODE_ENV: process.env.NODE_ENV || "production" },
                windowsHide: true,
                stdio: ["ignore", "pipe", "pipe", "ipc"]
            }
        );
        const runtime = {
            child,
            catalog: null,
            startedAt: Date.now()
        };
        let settled = false;
        let readyTimer = null;

        pipeOutput(child.stdout, "[BIXIE][COMMANDS] ");
        pipeOutput(child.stderr, "[BIXIE][COMMANDS] ");

        const finish = error => {
            if (settled) return;
            settled = true;
            if (readyTimer) clearTimeout(readyTimer);
            if (error) {
                child.kill("SIGTERM");
                reject(error);
            } else {
                resolve(runtime);
            }
        };

        child.on("message", message => {
            if (!message || message.type !== "ready") return;
            if (!message.ok || !message.catalog) {
                finish(new Error("The command worker rejected its catalog: " + String(message.error || "unknown error")));
                return;
            }
            runtime.catalog = message.catalog;
            finish();
        });

        child.once("error", error => finish(new Error("The command worker could not start: " + error.message)));
        child.once("exit", (code, signal) => {
            if (commandsRuntime === runtime) commandsRuntime = null;
            if (!settled) {
                finish(new Error(
                    "The command worker exited before loading the catalog (code " + String(code) +
                    (signal ? ", signal " + signal : "") + ")."
                ));
            }
            console.warn("[BIXIE][COMMANDS] Worker stopped.", { code, signal });
        });

        readyTimer = setTimeout(
            () => finish(new Error("The command worker did not report ready within 15 seconds.")),
            15_000
        );
        readyTimer.unref?.();
    });
}

async function stopRuntime(runtime) {
    if (!isRunning(runtime)) return false;
    const child = runtime.child;

    const exited = new Promise(resolve => {
        if (!isRunning(runtime)) return resolve();
        child.once("exit", resolve);
    });

    try {
        if (child.connected) {
            child.send({ type: "request", id: Date.now(), action: "shutdown" });
        } else {
            child.kill("SIGTERM");
        }
    } catch {
        child.kill("SIGTERM");
    }

    const killTimer = setTimeout(() => {
        if (isRunning(runtime)) child.kill("SIGKILL");
    }, 5000);
    killTimer.unref?.();

    await exited;
    clearTimeout(killTimer);
    return true;
}

export function getCommandsCatalog() {
    return commandsCatalog ? structuredClone(commandsCatalog) : null;
}

export function getCommandsProcessStatus() {
    if (!isRunning(commandsRuntime)) {
        return {
            status: "stopped",
            running: false,
            version: commandsCatalog?.version || null,
            stats: commandsCatalog?.stats || null
        };
    }

    return {
        status: "running",
        running: true,
        pid: commandsRuntime.child.pid || null,
        version: commandsRuntime.catalog?.version || null,
        stats: commandsRuntime.catalog?.stats || null,
        uptimeSeconds: Math.max(0, Math.floor((Date.now() - commandsRuntime.startedAt) / 1000))
    };
}

export async function startCommandsProcess() {
    if (shuttingDown) return { status: "shutting-down", catalog: getCommandsCatalog() };
    if (reloadPromise) return { status: "reloading", catalog: getCommandsCatalog() };
    if (stopPromise) return { status: "stopping", catalog: getCommandsCatalog() };
    if (isRunning(commandsRuntime)) return { status: "already-running", catalog: getCommandsCatalog() };
    if (startPromise) return { status: "preparing", catalog: getCommandsCatalog() };

    startPromise = (async () => {
        const home = getCommandsHome();
        await prepareCommandsRepository(home);
        if (shuttingDown) return { status: "shutting-down", catalog: getCommandsCatalog() };

        const runtime = await startWorker(home);
        commandsRuntime = runtime;
        commandsCatalog = runtime.catalog;
        console.info("[BIXIE][COMMANDS] Independent command catalog worker started.", {
            version: commandsCatalog.version,
            stats: commandsCatalog.stats
        });
        return { status: "started", catalog: getCommandsCatalog() };
    })();

    try {
        return await startPromise;
    } finally {
        startPromise = null;
    }
}

export async function stopCommandsProcess({ shutdown = false } = {}) {
    if (shutdown) shuttingDown = true;
    if (reloadPromise && !shutdown) return { status: "reloading", catalog: getCommandsCatalog() };
    if (stopPromise) return await stopPromise;

    stopPromise = (async () => {
        if (startPromise) {
            try {
                await startPromise;
            } catch (error) {
                console.warn("[BIXIE][COMMANDS] Start failed before stop:", error.message);
            }
        }

        const runtime = commandsRuntime;
        if (!isRunning(runtime)) {
            commandsRuntime = null;
            return { status: "not-running", catalog: getCommandsCatalog() };
        }

        await stopRuntime(runtime);
        if (commandsRuntime === runtime) commandsRuntime = null;
        console.info("[BIXIE][COMMANDS] Independent command catalog worker stopped.");
        return { status: "stopped", catalog: getCommandsCatalog() };
    })();

    try {
        return await stopPromise;
    } finally {
        stopPromise = null;
    }
}

export async function reloadCommandsProcess() {
    if (shuttingDown) return { status: "shutting-down", catalog: getCommandsCatalog() };
    if (reloadPromise) return { status: "reloading", catalog: getCommandsCatalog() };

    reloadPromise = (async () => {
        if (startPromise) {
            try {
                await startPromise;
            } catch (error) {
                console.warn("[BIXIE][COMMANDS] Previous start failed before reload:", error.message);
            }
        }

        const home = getCommandsHome();
        await prepareCommandsRepository(home);
        if (shuttingDown) return { status: "shutting-down", catalog: getCommandsCatalog() };

        // Start and validate the new worker before replacing the current one.
        const previous = commandsRuntime;
        const next = await startWorker(home);
        commandsRuntime = next;
        commandsCatalog = next.catalog;
        if (previous && previous !== next) await stopRuntime(previous);

        console.info("[BIXIE][COMMANDS] Command catalog reloaded from main.", {
            version: commandsCatalog.version,
            stats: commandsCatalog.stats
        });
        return { status: previous ? "reloaded" : "started", catalog: getCommandsCatalog() };
    })();

    try {
        return await reloadPromise;
    } finally {
        reloadPromise = null;
    }
}
