import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenMatches, isLoopback, startupProblem } from "../src/auth.js";

test("no token configured means open access", () => {
  assert.equal(tokenMatches(undefined, ""), true);
  assert.equal(tokenMatches("anything", ""), true);
});

test("a configured token must match exactly", () => {
  assert.equal(tokenMatches("s3cret-value", "s3cret-value"), true);
  assert.equal(tokenMatches("s3cret-value ", "s3cret-value"), false);
  assert.equal(tokenMatches("", "s3cret-value"), false);
  assert.equal(tokenMatches(undefined, "s3cret-value"), false);
  assert.equal(tokenMatches("S3CRET-VALUE", "s3cret-value"), false);
});

test("loopback hosts are recognised", () => {
  for (const h of ["127.0.0.1", "localhost", "::1", "LOCALHOST"]) assert.equal(isLoopback(h), true, h);
  assert.equal(isLoopback("0.0.0.0"), false);
});

test("a public host without a token refuses to start", () => {
  assert.match(startupProblem({ host: "0.0.0.0", accessToken: "", allowOpen: false }), /ACCESS_TOKEN/);
  assert.equal(startupProblem({ host: "0.0.0.0", accessToken: "abc", allowOpen: false }), null);
  assert.equal(startupProblem({ host: "127.0.0.1", accessToken: "", allowOpen: false }), null);
  assert.equal(startupProblem({ host: "0.0.0.0", accessToken: "", allowOpen: true }), null);
});
