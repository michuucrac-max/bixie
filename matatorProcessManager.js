import { spawn } from "node:child_process";
import { access, mkdir, rename, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BIXIE_ROOT = path.dirname(fileURLToPath(import.meta.url));
const MATATOR_REPOSITORY = "https://github.com/michuucrac-max/bixie-matator.git";
const MATATOR_BRANCH = "main";

let matatorProcess = null;
let startPromise = null;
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

function getPythonCommand() {
    return String(process.env.MATATOR_PYTHON || "python3").trim() || "python3";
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
        const normaliseRemote = value => value.trim().replace(/\\.git$/i, "").replace(/\\/$/, "");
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

export async function startMatatorProcess() {
    if (shuttingDown) return { status: "shutting-down" };

    if (isRunning(matatorProcess)) {
        return { status: "already-running" };
    }

    if (startPromise) {
        return { status: "preparing" };
    }

    checkMatatorConfiguration();

    startPromise = (async () => {
        const home = getMatatorHome();
        const pythonCommand = getPythonCommand();

        await checkPython(pythonCommand);
        await prepareRepository(home);
        const dependenciesPath = await prepareDependencies(home, pythonCommand);

        if (shuttingDown) return { status: "shutting-down" };

        if (isRunning(matatorProcess)) {
            return { status: "already-running" };
        }

        const child = spawn(
            pythonCommand,
            ["-m", "bixie_matator"],
            {
                cwd: home,
                env: {
                    ...process.env,
                    PYTHONPATH: [
                        dependenciesPath,
                        process.env.PYTHONPATH || ""
                    ].filter(Boolean).join(path.delimiter),
                    PYTHONUNBUFFERED: "1"
                },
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

export async function stopMatatorProcess() {
    shuttingDown = true;
    const child = matatorProcess;
    if (!isRunning(child)) {
        matatorProcess = null;
        return;
    }

    child.kill("SIGTERM");

    await new Promise(resolve => {
        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            clearTimeout(timeout);
            child.removeListener("exit", finish);
            resolve();
        };

        const timeout = setTimeout(() => {
            if (isRunning(child)) child.kill("SIGKILL");
            finish();
        }, 8000);

        child.once("exit", finish);
    });

    if (matatorProcess === child) matatorProcess = null;
}
