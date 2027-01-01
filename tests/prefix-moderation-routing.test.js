import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("prefix commands dispatch before community automation and other message consumers", async () => {
  const source = await read("index.js");
  const dispatch = source.indexOf("if (await dispatchBixiePrefixMessage(message)) return;");
  const community = source.indexOf("await handleCommunityAutomationMessage(message)");
  const serverTools = source.indexOf("await handleServerToolsMessage(message)");
  assert.ok(dispatch >= 0, "the MessageCreate listener must invoke the early prefix dispatcher");
  assert.ok(community > dispatch, "community auto-responses must not consume prefix commands first");
  assert.ok(serverTools > dispatch, "active server-tool sessions must not consume prefix commands first");
  assert.match(source, /async function dispatchBixiePrefixMessage\(message\)/);
  assert.match(source, /await handleCommand\(message, commandName, args\)/);
});

test("Discord message router reaches moderation and custom-prefix handlers", async () => {
  const source = await read("index.js");
  assert.match(source, /handleModerationPrefix\(message, commandName, args\)/);
  assert.match(source, /handlePrefixCommand\(message, args\)/);
  assert.match(source, /handleModerationPrefix/);
  assert.doesNotMatch(source, /\["mod","automod"\]\.includes\(prefixCommand\)/);
});

test("prefix purge commands are normalized in Spanish and English", async () => {
  const source = await read("spanishCommands.js");
  assert.match(source, /limpiar:"purge"/);
  assert.match(source, /"limpiar-todo":"purgeall"/);
  assert.match(source, /limpiar:"purge",\s*"limpiar-todo":"purgeall"/);
});

test("moderation prefix handler supports purge, purgeall and writes audit cases", async () => {
  const source = await read("moderationFeatures.js");
  assert.match(source, /async function executePrefixPurge/);
  assert.match(source, /\["mod","purge","purgeall"\]/);
  assert.match(source, /source:"prefix"/);
  assert.match(source, /await record\(/);
  assert.match(source, /Gestionar mensajes/);
});

test("moderation storage writes a local recovery snapshot before cloud replication", async () => {
  const source = await read("moderationFeatures.js");
  const saveStart = source.indexOf("async function save()");
  const saveEnd = source.indexOf("function dataFor", saveStart);
  const saveSource = source.slice(saveStart, saveEnd);
  assert.ok(saveStart >= 0 && saveEnd > saveStart);
  assert.ok(saveSource.indexOf("writeLocalSnapshot()") < saveSource.indexOf("setStoredJson("));
  assert.match(source, /__bixieStorage\.updatedAt/);
  assert.match(source, /remoteUpdatedAt>=localUpdatedAt/);
});
