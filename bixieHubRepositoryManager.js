import { spawn } from "node:child_process";
import { access, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BIXIE_ROOT = path.dirname(fileURLToPath(import.meta.url));
const HUB_REPOSITORY = "https://github.com/michuucrac-max/bixiehub.git";
const HUB_BRANCH = "main";
let preparation = null;
let enabled = false;
let action = null;
let status = { state: "not-started", revision: null, lastError: null, updatedAt: null };

export function getBixieHubRoot() {
    const configured = String(process.env.BIXIE_HUB_HOME || "").trim();
    return path.resolve(configured || path.join(os.tmpdir(), "bixie-hub"));
}
export function getBixieHubPublicDirectory() {
    return path.join(getBixieHubRoot(), "public");
}
export function isBixieHubEnabled() {
    return enabled;
}
export function getBixieHubRepositoryStatus() {
    return { ...status, enabled };
}
function safeError(error) {
    return String(error?.message || error || "Unknown Bixie Hub repository error.").replace(/\s+/g, " ").slice(0, 260);
}
function inside(parent, candidate) {
    const relative = path.relative(parent, candidate);
    return relative === "" || (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative));
}
function assertExternal(home) {
    if (inside(BIXIE_ROOT, home)) throw new Error("BIXIE_HUB_HOME must be outside the Bixie Discord repository.");
}
async function exists(target) {
    try { await access(target); return true; } catch { return false; }
}
function runGit(args, cwd, label) {
    return new Promise((resolve, reject) => {
        const child = spawn("git", args, { cwd, env: process.env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
        let stderr = "";
        child.stderr.on("data", chunk => { stderr = (stderr + chunk.toString("utf8")).slice(-3000); });
        child.once("error", error => reject(new Error(label + ": " + error.message)));
        child.once("close", (code, signal) => {
            if (code === 0) return resolve();
            reject(new Error(label + " failed (exit " + String(code) + (signal ? ", " + signal : "") + "). " + stderr.trim().slice(-500)));
        });
    });
}
function gitOutput(args, cwd, label) {
    return new Promise((resolve, reject) => {
        const child = spawn("git", args, { cwd, env: process.env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
        let stdout = "", stderr = "";
        child.stdout.on("data", chunk => { stdout += chunk.toString("utf8"); });
        child.stderr.on("data", chunk => { stderr = (stderr + chunk.toString("utf8")).slice(-2000); });
        child.once("error", error => reject(new Error(label + ": " + error.message)));
        child.once("close", code => code === 0 ? resolve(stdout.trim()) : reject(new Error(label + " failed: " + stderr.trim().slice(-400))));
    });
}
async function readRevision(home) {
    const revision = await gitOutput(["-C", home, "rev-parse", "--short=12", "HEAD"], BIXIE_ROOT, "Bixie Hub revision");
    return revision || null;
}
async function prepareRepository() {
    const home = getBixieHubRoot();
    assertExternal(home);
    if (await exists(path.join(home, ".git"))) {
        const origin = await gitOutput(["-C", home, "remote", "get-url", "origin"], BIXIE_ROOT, "Bixie Hub repository identity");
        const normalize = value => value.trim().replace(/\.git$/i, "").replace(/\/$/, "");
        if (normalize(origin) !== normalize(HUB_REPOSITORY)) throw new Error("BIXIE_HUB_HOME points to a different Git repository.");
        await runGit(["-C", home, "fetch", "--prune", "origin", HUB_BRANCH], BIXIE_ROOT, "Bixie Hub fetch");
        await runGit(["-C", home, "checkout", HUB_BRANCH], BIXIE_ROOT, "Bixie Hub checkout");
        await runGit(["-C", home, "pull", "--ff-only", "origin", HUB_BRANCH], BIXIE_ROOT, "Bixie Hub fast-forward update");
    } else {
        await mkdir(path.dirname(home), { recursive: true });
        await runGit(["clone", "--depth", "1", "--branch", HUB_BRANCH, HUB_REPOSITORY, home], path.dirname(home), "Bixie Hub clone");
    }
    if (!await exists(path.join(getBixieHubPublicDirectory(), "index.html"))) {
        throw new Error("The Bixie Hub repository does not contain public/index.html.");
    }
    const revision = await readRevision(home);
    status = { state: "ready", revision, lastError: null, updatedAt: new Date().toISOString() };
    console.info("[BIXIE][HUB] Bixie Hub repository is ready:", revision);
    return { home, revision };
}
export async function prepareBixieHubRepository() {
    if (!preparation) preparation = prepareRepository();
    const current = preparation;
    try { return await current; }
    finally { if (preparation === current) preparation = null; }
}
export async function startBixieHub({ allowCachedOnError = false } = {}) {
    if (enabled) return { state: "already-running" };
    if (action) return { state: "busy" };
    const operation = (async () => {
        let result;
        try {
            result = await prepareBixieHubRepository();
        } catch (error) {
            if (!allowCachedOnError) throw error;
            const home = getBixieHubRoot();
            let valid = false;
            try {
                assertExternal(home);
                const hasGit = await exists(path.join(home, ".git"));
                const hasIndex = await exists(path.join(getBixieHubPublicDirectory(), "index.html"));
                if (hasGit && hasIndex) {
                    const origin = await gitOutput(["-C", home, "remote", "get-url", "origin"], BIXIE_ROOT, "Bixie Hub cached checkout check");
                    const normalize = value => value.trim().replace(/\.git$/i, "").replace(/\/$/, "");
                    valid = normalize(origin) === normalize(HUB_REPOSITORY);
                }
            } catch { valid = false; }
            if (!valid) {
                status = { ...status, state: "error", lastError: safeError(error) };
                throw error;
            }
            let revision = null;
            try { revision = await readRevision(home); } catch {}
            status = { state: "cached", revision, lastError: safeError(error), updatedAt: status.updatedAt };
            console.warn("[BIXIE][HUB] Serving verified cached checkout; update failed:", status.lastError);
            result = { home, revision, cached: true };
        }
        enabled = true;
        console.info("[BIXIE][HUB] Bixie Hub static site serving enabled.");
        return { state: result.cached ? "cached" : "started", ...result };
    })();
    action = operation;
    try { return await operation; }
    finally { if (action === operation) action = null; }
}
