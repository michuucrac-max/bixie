import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ActivityType } from "discord.js";

const catalogue = JSON.parse(fs.readFileSync("status.json", "utf8"));
const runtime = fs.readFileSync("index.js", "utf8");

test("Bixie rotates the full set of Discord activity styles", () => {
  assert.equal(catalogue.version, 15);
  assert.equal(catalogue.language, "es");
  assert.equal(catalogue.interval, 30_000);
  assert.ok(catalogue.statuses.length >= 8, "The default rotation should include more than the old three entries.");

  const configuredTypes = new Set(catalogue.statuses.map(item => item.type));
  for (const type of ["Playing", "Listening", "Watching", "Competing", "Custom", "Streaming"]) {
    assert.ok(configuredTypes.has(type), "Missing Discord activity type: " + type);
    assert.ok(Object.hasOwn(ActivityType, type), "discord.js does not expose ActivityType." + type);
  }

  for (const item of catalogue.statuses) {
    assert.equal(item.status, "online");
    assert.ok(item.text.length > 0 && item.text.length <= 128, "Discord activity text must fit within its 128-character limit.");
  }
});

test("The presence catalogue upgrade replaces the older three-entry database version", () => {
  assert.match(runtime, /const requiredVersion = Math\.max\(15,/);
  assert.match(runtime, /Number\(stored\.version\) >= requiredVersion/);
  assert.match(runtime, /setStoredJson\("status\.json", data\)/);
});

test("Streaming is an explicit optional rotation entry and needs a valid Twitch or YouTube URL", () => {
  assert.ok(catalogue.statuses.some(item => item.type === "Streaming"));
  assert.match(runtime, /const configuredStreamUrl = String\\(status\\.url \\|\\| process\\.env\\.BIXIE_STREAM_URL \\|\\| ""\\)\\.trim\\(\\)/);
  assert.match(runtime, /type: ActivityType\\.Streaming, url: configuredStreamUrl/);
  assert.doesNotMatch(runtime, /statuses\\.push\\(/);
});

test("Discord activity text is bounded before being sent", () => {
  assert.match(runtime, /configuredText\)\.slice\(0, 128\)/);
  assert.match(runtime, /type: ActivityType\.Custom,[\s\S]*state: text/);
});
