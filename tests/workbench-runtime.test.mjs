import assert from "node:assert/strict";
import test from "node:test";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { POST as bufferedPost, GET as status } from "../src/app/api/terminal-run/route.ts";
import { POST as streamPost } from "../src/app/api/terminal-run/stream/route.ts";
import { handleWorkbenchPost } from "../src/lib/workbench-runtime.mjs";

function request(body, options = {}) {
  return new Request("http://localhost/api/terminal-run", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(body), ...options,
  });
}

test("actual route entry points reject by default without calling analyzer", async () => {
  process.env.VYPER_GUARD_ENABLE_HOSTED_WORKBENCH = "1";
  process.env.VYPER_GUARD_BIN = "/tmp/not-a-runner";
  assert.equal((await (await status()).json()).configured, false);
  for (const route of [bufferedPost, streamPost]) {
    const res = await route(request({ preset: "analyze", source: "pass" }));
    assert.equal(res.status, 503);
    assert.match((await res.json()).error, /disabled/i);
  }
  delete process.env.VYPER_GUARD_ENABLE_HOSTED_WORKBENCH;
  delete process.env.VYPER_GUARD_BIN;
});

test("bounded runner routes require exact allowlist and pinned executable", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "workbench-test-"));
  const bin = path.join(dir, "test-runner");
  try {
    await fs.writeFile(bin, "#!/bin/sh\nif [ \"$1\" = \"--version\" ]; then echo 'vyper-guard 0.7.0'; exit 0; fi\nif [ -n \"$WORKBENCH_TEST_SECRET\" ]; then exit 90; fi\necho 'synthetic analyzer output'\n", { mode: 0o700 });
    const localBuffered = (request) => handleWorkbenchPost(request, false, { bin });
    const localStream = (request) => handleWorkbenchPost(request, true, { bin });
    process.env.WORKBENCH_TEST_SECRET = "canary-not-a-real-secret";
    const sample = { preset: "analyze", source: "x: uint256", filename: "Test.vy" };
    for (const route of [localBuffered, localStream]) {
      for (const payload of [null, [], { preset: "constructor", source: "pass" },
        { ...sample, source: 1 }, { ...sample, filename: "../test.vy" },
        { ...sample, unexpected: true }]) {
        assert.equal((await route(request(payload))).status, 400);
      }
      assert.equal((await route(request({ ...sample, source: "x".repeat(300001) }))).status, 413);
      assert.equal((await route(request({ ...sample, source: "x".repeat(350001) }))).status, 413);
      assert.equal((await route(request({ ...sample, preset: "explorer" }))).status, 503);
      assert.equal((await route(request(sample, { headers: { "content-type": "text/plain" } }))).status, 415);
    }
    const buffered = await (await localBuffered(request(sample))).json();
    assert.equal(buffered.exitCode, 0);
    assert.equal(buffered.stdout.trim(), "synthetic analyzer output");
    assert.equal(buffered.command, "vyper-guard analyze Test.vy");
    const streamed = await localStream(request(sample));
    const events = (await streamed.text()).trim().split("\n").map(JSON.parse);
    assert.ok(events.some((event) => event.type === "stdout" && event.chunk.includes("synthetic analyzer output")));
    assert.equal(events.at(-1).type, "done");
    assert.equal(events.at(-1).exitCode, 0);
    await fs.writeFile(bin, "#!/bin/sh\necho 'vyper-guard 0.6.0'\n", { mode: 0o700 });
    assert.equal((await localBuffered(request(sample))).status, 503);
    const mismatch = (await (await localStream(request(sample))).text()).trim().split("\n").map(JSON.parse);
    assert.ok(mismatch.some((event) => event.type === "error" && event.message.includes("Pinned analyzer")));
    assert.equal(mismatch.at(-1).exitCode, null);
  } finally {
    delete process.env.WORKBENCH_TEST_SECRET;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("cancelled stream terminates the process group and cleans up the admission slot", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "workbench-cancel-"));
  const bin = path.join(dir, "test-runner");
  const marker = path.join(dir, "unexpected-completion");
  try {
    await fs.writeFile(bin, `#!/bin/sh
if [ "$1" = "--version" ]; then echo 'vyper-guard 0.7.0'; exit 0; fi
echo started
sleep 1
touch "${marker}"
`, { mode: 0o700 });
    const localBuffered = (request) => handleWorkbenchPost(request, false, { bin });
    const localStream = (request) => handleWorkbenchPost(request, true, { bin });
    const res = await localStream(request({ preset: "analyze", source: "pass" }));
    const reader = res.body.getReader();
    let received = "";
    for (let i = 0; i < 4 && !received.includes("started"); i++) {
      const { done, value } = await reader.read();
      if (done) break;
      received += new TextDecoder().decode(value);
    }
    assert.match(received, /started/);
    await reader.cancel();
    await new Promise(resolve => setTimeout(resolve, 1250));
    await assert.rejects(fs.stat(marker), { code: "ENOENT" });
    await fs.writeFile(bin, `#!/bin/sh
if [ "$1" = "--version" ]; then echo 'vyper-guard 0.7.0'; else head -c 300000 /dev/zero | tr '\\000' x; fi
`, { mode: 0o700 });
    const capped = await (await localBuffered(request({ preset: "analyze", source: "pass" }))).json();
    assert.equal(capped.truncated, true);
    assert.equal(Buffer.byteLength(capped.stdout), 220000);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
