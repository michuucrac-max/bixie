import test from "node:test";
import assert from "node:assert/strict";

import { runShutdownStep } from "../shutdownCoordinator.js";

const quietLogger = {
    info() {},
    error() {}
};

test("shutdown coordinator reports a completed task", async () => {
    const result = await runShutdownStep("fast task", async () => 42, {
        timeoutMs: 100,
        logger: quietLogger
    });
    assert.equal(result.status, "completed");
    assert.equal(result.value, 42);
    assert.ok(result.elapsedMs >= 0);
});

test("shutdown coordinator captures failures without rejecting the shutdown flow", async () => {
    const failure = new Error("storage unavailable");
    const result = await runShutdownStep("failed task", async () => {
        throw failure;
    }, {
        timeoutMs: 100,
        logger: quietLogger
    });
    assert.equal(result.status, "failed");
    assert.equal(result.error, failure);
});

test("shutdown coordinator gives up waiting for a task that never settles", async () => {
    const result = await runShutdownStep("stuck task", () => new Promise(() => {}), {
        timeoutMs: 15,
        logger: quietLogger
    });
    assert.equal(result.status, "timed-out");
    assert.equal(result.timeoutMs, 15);
});

test("shutdown coordinator handles a synchronous operation error", async () => {
    const result = await runShutdownStep("sync failure", () => {
        throw new Error("sync error");
    }, {
        timeoutMs: 100,
        logger: quietLogger
    });
    assert.equal(result.status, "failed");
    assert.match(result.error.message, /sync error/);
});
