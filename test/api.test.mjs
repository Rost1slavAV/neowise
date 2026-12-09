import { test, before, after } from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";

let serverProcess;

before(async () => {
  serverProcess = spawn("node", ["server.mjs"], {
    env: { ...process.env, PORT: "3100" },
    stdio: "ignore",
  });
  await new Promise((resolve) => setTimeout(resolve, 500));
});

after(() => {
  serverProcess?.kill();
});

async function postTriage(text) {
  const response = await fetch("http://127.0.0.1:3100/api/triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  return { status: response.status, body: await response.json() };
}

test("returns 400 on empty input", async () => {
  const { status, body } = await postTriage("");
  assert.strictEqual(status, 400);
  assert.strictEqual(body.status, "invalid_input");
});

test("returns 400 on missing text", async () => {
  const response = await fetch("http://127.0.0.1:3100/api/triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const body = await response.json();
  assert.strictEqual(response.status, 400);
  assert.strictEqual(body.status, "invalid_input");
});

test("returns 400 on broken JSON", async () => {
  const response = await fetch("http://127.0.0.1:3100/api/triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "not-json",
  });
  const body = await response.json();
  assert.strictEqual(response.status, 400);
  assert.strictEqual(body.status, "invalid_input");
});

test("returns manual_review on model timeout", async () => {
  const { status, body } = await postTriage("[timeout] test");
  assert.strictEqual(status, 200);
  assert.strictEqual(body.status, "manual_review");
  assert.strictEqual(body.topic, null);
  assert.strictEqual(body.draft, null);
});

test("returns manual_review on model error", async () => {
  const { status, body } = await postTriage("[error] test");
  assert.strictEqual(status, 200);
  assert.strictEqual(body.status, "manual_review");
});

test("returns manual_review on bad JSON", async () => {
  const { status, body } = await postTriage("[bad-json] test");
  assert.strictEqual(status, 200);
  assert.strictEqual(body.status, "manual_review");
});

test("returns manual_review on bad topic", async () => {
  const { status, body } = await postTriage("[bad-topic] test");
  assert.strictEqual(status, 200);
  assert.strictEqual(body.status, "manual_review");
});

test("returns manual_review on empty draft", async () => {
  const { status, body } = await postTriage("[empty-draft] test");
  assert.strictEqual(status, 200);
  assert.strictEqual(body.status, "manual_review");
});

test("returns ready on valid input", async () => {
  const { status, body } = await postTriage("Проблема с доставкой");
  assert.strictEqual(status, 200);
  assert.strictEqual(body.status, "ready");
  assert.strictEqual(body.topic, "delivery");
  assert.ok(body.draft.length > 0);
});