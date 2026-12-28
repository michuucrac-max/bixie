import test from "node:test";
import assert from "node:assert/strict";
import { runTasksWithDeadline, closeHttpServerWithin } from "../shutdownUtils.js";
import { createServer } from "node:http";

test("runTasksWithDeadline reports successful tasks", async () => {
    const result = await runTasksWithDeadline([
        ["storage-a", async () => {}],
        ["storage-b", async () => {}]
    ], 100);

    assert.equal(result.completed, true);
    assert.equal(result.timedOut, false);
    assert.deepEqual(result.pending, []);
    assert.equal(result.results.length, 2);
    assert.ok(result.results.every(item => item.status === "fulfilled"));
});

test("runTasksWithDeadline reports a task that exceeds the deadline", async () => {
    const result = await runTasksWithDeadline([
        ["discord-flush", () => new Promise(() => {})]
    ], 5);

    assert.equal(result.completed, false);
    assert.equal(result.timedOut, true);
    assert.deepEqual(result.pending, ["discord-flush"]);
});

test("runTasksWithDeadline captures task errors without rejecting the group", async () => {
    const failure = new Error("storage unavailable");
    const result = await runTasksWithDeadline([
        ["storage", async () => { throw failure; }]
    ], 100);

    assert.equal(result.completed, true);
    assert.equal(result.results[0].status, "rejected");
    assert.equal(result.results[0].reason, failure);
});

test("closeHttpServerWithin closes a listening HTTP server", async () => {
    const server = createServer((_request, response) => response.end("ok"));
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });

    const result = await closeHttpServerWithin(server, 100);
    assert.equal(result.closed, true);
    assert.equal(result.timedOut, false);
    assert.equal(server.listening, false);
});
