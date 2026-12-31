import { spawn } from "node:child_process";
import { access, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BIXIE_ROOT = path.dirname(fileURLToPath(import.meta.url));
const WEB_REPOSITORY = "https://github.com/michuucrac-max/bixie-web.git";
const WEB_BRANCH = "main";

let preparePromise = null;
let bixieWebEnabled = false;
let actionPromise = null;
let repositoryStatus = {
    status: "not-started",
    revision: null,
    commitDate: null,
    lastError: null,
    updatedAt: null
};

function setRepositoryStatus(status, metadata = {}) {
    repositoryStatus = {
        status,
        revision: metadata.revision ?? repositoryStatus.revision,
        commitDate: metadata.commitDate ?? repositoryStatus.commitDate,
        lastError: metadata.lastError ?? null,
        updatedAt: status === "updated" || status === "cached"
            ? new Date().toISOString()
            : repositoryStatus.updatedAt
    };
}

function safeErrorMessage(error) {
    return String(error?.message || error || "Unknown Bixie Web repository error.")
        .replace(/\\s+/g, " ")
        .slice(0, 280);
}

export function getBixieWebRepositoryStatus() {
    return {
        status: repositoryStatus.status,
        enabled: bixieWebEnabled,
        revision: repositoryStatus.revision,
        commitDate: repositoryStatus.commitDate,
        lastError: repositoryStatus.lastError,
        updatedAt: repositoryStatus.updatedAt
    };
}

export function getBixieWebRoot() {
    const configured = String(process.env.BIXIE_WEB_HOME || "").trim();
    return path.resolve(configured || path.join(os.tmpdir(), "bixie-web"));
}

export function getBixieWebPublicDirectory() {
    return path.join(getBixieWebRoot(), "public");
}

function isInside(parent, candidate) {
    const relative = path.relative(parent, candidate);
    return relative === "" ||
        (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative));
}

function assertExternalDirectory(home) {
    if (isInside(BIXIE_ROOT, home)) {
        throw new Error("BIXIE_WEB_HOME must be outside the Bixie Discord repository.");
    }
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
            if (line.trim()) console.log(label + line.slice(0, 800));
        }
    });
    stream.on("end", () => {
        if (pending.trim()) console.log(label + pending.slice(0, 800));
        pending = "";
    });
}

function runGit(args, cwd, label) {
    return new Promise((resolve, reject) => {
        const child = spawn("git", args, {
            cwd,
            env: process.env,
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"]
        });
        pipeOutput(child.stdout, "[BIXIE][WEB][SETUP] ");
        pipeOutput(child.stderr, "[BIXIE][WEB][SETUP] ");
        child.once("error", error => reject(new Error(label + ": " + error.message)));
        child.once("close", (code, signal) => {
            if (code === 0) return resolve();
            reject(new Error(
                label + " failed (exit code " + String(code) +
                (signal ? ", signal " + signal : "") + ")."
            ));
        });
    });
}

function readGitOutput(args, cwd, label) {
    return new Promise((resolve, reject) => {
        const child = spawn("git", args, {
            cwd,
            env: process.env,
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"]
        });
        let stdout = "";
        let stderr = "";
        child.stdout?.on("data", chunk => { stdout += chunk.toString("utf8"); });
        child.stderr?.on("data", chunk => { stderr += chunk.toString("utf8"); });
        child.once("error", error => reject(new Error(label + ": " + error.message)));
        child.once("close", (code, signal) => {
            if (code === 0) return resolve(stdout.trim());
            reject(new Error(
                label + " failed (exit code " + String(code) +
                (signal ? ", signal " + signal : "") +
                (stderr.trim() ? ": " + stderr.trim().slice(0, 350) : "") + ")."
            ));
        });
    });
}

async function readRepositoryRevision(home) {
    const [revision, commitDate] = await Promise.all([
        readGitOutput(
            ["-C", home, "rev-parse", "--short=12", "HEAD"],
            BIXIE_ROOT,
            "Bixie Web revision check"
        ),
        readGitOutput(
            ["-C", home, "log", "-1", "--format=%cI"],
            BIXIE_ROOT,
            "Bixie Web commit date check"
        )
    ]);
    return {
        revision: /^[0-9a-f]{7,40}$/i.test(revision) ? revision : null,
        commitDate: /^\\d{4}-\\d{2}-\\d{2}T/.test(commitDate) ? commitDate : null
    };
}

async function prepareRepository() {
    setRepositoryStatus("updating", { lastError: null });
    try {
        const home = getBixieWebRoot();
        assertExternalDirectory(home);

        if (await pathExists(home)) {
            if (!await pathExists(path.join(home, ".git"))) {
                throw new Error(
                    "BIXIE_WEB_HOME exists but is not the Bixie Web Git repository. " +
                    "Choose another BIXIE_WEB_HOME or remove the unused directory."
                );
            }

            const origin = await readGitOutput(
                ["-C", home, "remote", "get-url", "origin"],
                BIXIE_ROOT,
                "Bixie Web repository identity check"
            );
            const normalise = value => value.trim().replace(/\\.git$/i, "").replace(/\\/$/, "");
            if (normalise(origin) !== normalise(WEB_REPOSITORY)) {
                throw new Error(
                    "BIXIE_WEB_HOME points to a different Git repository. " +
                    "Use a clean directory for Bixie Web."
                );
            }

            await runGit(
                ["-C", home, "pull", "--ff-only", "origin", WEB_BRANCH],
                BIXIE_ROOT,
                "Bixie Web repository update"
            );
        } else {
            await mkdir(path.dirname(home), { recursive: true });
            await runGit(
                ["clone", "--depth", "1", "--branch", WEB_BRANCH, WEB_REPOSITORY, home],
                path.dirname(home),
                "Bixie Web repository clone"
            );
        }

        if (!await pathExists(getBixieWebPublicDirectory())) {
            throw new Error("The Bixie Web repository does not contain its public/ directory.");
        }

        const revision = await readRepositoryRevision(home);
        setRepositoryStatus("updated", revision);
        console.info("[BIXIE][WEB] Independent Bixie Web repository is ready:", revision);
        return { status: "ready", directory: home, ...revision };
    } catch (error) {
        setRepositoryStatus("error", { lastError: safeErrorMessage(error) });
        throw error;
    }
}

export async function prepareBixieWebRepository() {
    if (!preparePromise) {
        preparePromise = prepareRepository();
    }

    const currentPreparation = preparePromise;
    try {
        return await currentPreparation;
    } finally {
        if (preparePromise === currentPreparation) preparePromise = null;
    }
}

export function isBixieWebEnabled() {
    return bixieWebEnabled;
}

export async function startBixieWeb({ allowCachedOnError = false } = {}) {
    if (bixieWebEnabled) return { status: "already-running" };
    if (actionPromise) return { status: "busy" };

    const operation = (async () => {
        let result;

        try {
            result = await prepareBixieWebRepository();
        } catch (error) {
            if (!allowCachedOnError) throw error;

            const home = getBixieWebRoot();
            let cachedCheckoutIsValid = false;

            try {
                assertExternalDirectory(home);
                const hasGitMetadata = await pathExists(path.join(home, ".git"));
                const hasPublicDirectory = await pathExists(getBixieWebPublicDirectory());

                if (hasGitMetadata && hasPublicDirectory) {
                    const origin = await readGitOutput(
                        ["-C", home, "remote", "get-url", "origin"],
                        BIXIE_ROOT,
                        "Bixie Web cached repository identity check"
                    );
                    const normalise = value => value.trim().replace(/\.git$/i, "").replace(/\/$/, "");
                    cachedCheckoutIsValid = normalise(origin) === normalise(WEB_REPOSITORY);
                }
            } catch {
                cachedCheckoutIsValid = false;
            }

            if (!cachedCheckoutIsValid) {
                setRepositoryStatus("error", { lastError: safeErrorMessage(error) });
                throw error;
            }

            let revision = { revision: null, commitDate: null };
            try {
                revision = await readRepositoryRevision(home);
            } catch (revisionError) {
                console.warn("[BIXIE][WEB] Could not read the cached website revision:", safeErrorMessage(revisionError));
            }
            setRepositoryStatus("cached", {
                ...revision,
                lastError: safeErrorMessage(error)
            });
            console.warn("[BIXIE][WEB] Serving a verified cached website checkout because the update failed:", {
                revision: revision.revision,
                commitDate: revision.commitDate,
                updateError: safeErrorMessage(error)
            });
            result = { status: "cached", directory: home, ...revision };
        }

        bixieWebEnabled = true;
        console.info("[BIXIE][WEB] Public website serving enabled.");
        return { status: "started", directory: result.directory };
    })();

    actionPromise = operation;
    try {
        return await operation;
    } finally {
        if (actionPromise === operation) actionPromise = null;
    }
}

export async function reloadBixieWeb() {
    if (actionPromise) return { status: "busy" };

    const operation = (async () => {
        const result = await prepareBixieWebRepository();
        bixieWebEnabled = true;
        console.info("[BIXIE][WEB] Public website updated from main and serving enabled.");
        return { status: "reloaded", directory: result.directory };
    })();

    actionPromise = operation;
    try {
        return await operation;
    } finally {
        if (actionPromise === operation) actionPromise = null;
    }
}

export async function stopBixieWeb() {
    if (actionPromise) {
        try {
            await actionPromise;
        } catch {
            // A failed update must not prevent the website from being disabled.
        }
    }

    const wasEnabled = bixieWebEnabled;
    bixieWebEnabled = false;
    console.info("[BIXIE][WEB] Public website serving disabled.");
    return { status: wasEnabled ? "stopped" : "not-running" };
}
