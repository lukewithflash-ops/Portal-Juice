import assert from "node:assert/strict";
import { claimProblem, inviteLink, makeCode, normalizeCode, REF_ALPHABET, REF_LEN } from "../src/lib/referralCore";
import { parseReview, shouldAskReview, emptyReview } from "../src/lib/reviewPromptCore";

const code = makeCode(() => 0);
assert.equal(code.length, REF_LEN);
assert.equal(normalizeCode(code), code);
assert.equal(normalizeCode(" abcd-2345 "), "ABCD2345");
for (const bad of ["", "ABC", "ABCD234O", "ABCD23456", null, 5]) assert.equal(normalizeCode(bad as never), null);
assert.ok(![..."01OI"].some((c) => REF_ALPHABET.includes(c)));
assert.equal(inviteLink("https://x.app/", "ABCD2345"), "https://x.app/r/ABCD2345");

const now = Date.parse("2026-12-01T12:00:00Z");
const fresh = { id: "n", providers: ["email"], createdAt: "2026-11-30T00:00:00Z" };
assert.equal(claimProblem(fresh, "r", now), null);
assert.match(claimProblem(fresh, null, now) ?? "", /isn't valid/);
assert.match(claimProblem(fresh, "n", now) ?? "", /own invite/);
assert.match(claimProblem({ ...fresh, providers: ["device"] }, "r", now) ?? "", /^Sign in/);
assert.match(claimProblem({ ...fresh, createdAt: "2026-01-01T00:00:00Z" }, "r", now) ?? "", /new accounts/);
assert.match(claimProblem({ ...fresh, createdAt: "garbage" }, "r", now) ?? "", /new accounts/);

const day = 86400000;
assert.equal(shouldAskReview({ ...emptyReview(), visits: 1 }, "win", now), false);
assert.equal(shouldAskReview({ ...emptyReview(), visits: 2 }, "win", now), true);
assert.equal(shouldAskReview({ ...emptyReview(), visits: 2 }, "visit", now), false);
assert.equal(shouldAskReview({ ...emptyReview(), visits: 3 }, "visit", now), true);
assert.equal(shouldAskReview({ visits: 9, wins: 4, lastAsked: now - 10 * day }, "win", now), false);
assert.equal(shouldAskReview({ visits: 9, wins: 4, lastAsked: now - 121 * day }, "visit", now), true);
assert.deepEqual(parseReview("nope"), emptyReview());
console.log("referral + review prompt: ok");
