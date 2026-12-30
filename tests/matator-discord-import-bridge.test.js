import test from "node:test";
import assert from "node:assert/strict";

import { parseDiscordInviteUrl } from "../controllers/matatorDiscordImportBridge.js";


test("accepts standard Discord invite URL forms", () => {
    assert.equal(parseDiscordInviteUrl("https://discord.gg/InviteCode"), "InviteCode");
    assert.equal(parseDiscordInviteUrl("https://discord.com/invite/InviteCode"), "InviteCode");
    assert.equal(parseDiscordInviteUrl("https://www.discord.com/invite/Invite-Code?event=123"), "Invite-Code");
});

test("rejects non-Discord hosts and unsafe URL forms", () => {
    assert.throws(() => parseDiscordInviteUrl("https://discord.gg.evil.example/InviteCode"));
    assert.throws(() => parseDiscordInviteUrl("http://discord.gg/InviteCode"));
    assert.throws(() => parseDiscordInviteUrl("https://user@discord.gg/InviteCode"));
    assert.throws(() => parseDiscordInviteUrl("https://example.com/InviteCode"));
});

test("rejects URLs without an invite code", () => {
    assert.throws(() => parseDiscordInviteUrl("https://discord.gg/"));
    assert.throws(() => parseDiscordInviteUrl("https://discord.com/channels/123/456"));
});
