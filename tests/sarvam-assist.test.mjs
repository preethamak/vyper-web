import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../src/app/api/sarvam-assist/route.ts";

test("hosted Sarvam is unavailable even with an owner key configured", async () => {
  const previousKey = process.env.SARVAM_API_KEY;
  const previousFetch = globalThis.fetch;
  let outbound = 0;
  process.env.SARVAM_API_KEY = "synthetic-test-only-key";
  globalThis.fetch = async () => {
    outbound++;
    throw new Error("Unexpected provider call");
  };
  try {
    const bodies = [
      '{"mode":"summary","analysis":{"outputExcerpt":"synthetic"}}',
      '{"mode":"qa","analysis":{"outputExcerpt":"synthetic"},"prompt":"test"}',
      '{"mode":"translate","text":"synthetic"}',
      '{"mode":"tts","text":"synthetic"}',
      '{"mode":"unknown"}',
      "{malformed",
      null,
      "x".repeat(1_000_000),
    ];
    for (const body of bodies) {
      const request = new Request("http://localhost/api/sarvam-assist", {
        method: "POST", body,
      });
      const response = await POST(request);
      assert.equal(response.status, 503);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(request.bodyUsed, false);
      const payload = await response.json();
      assert.equal(payload.code, "sarvam_assist_unavailable");
      assert.deepEqual(Object.keys(payload).sort(), ["code", "error"]);
      assert.match(payload.error, /unavailable/);
      assert.doesNotMatch(JSON.stringify(payload), /synthetic-test-only-key/);
    }
    assert.equal(outbound, 0);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = previousKey;
  }
});

test("disabled endpoint does not pull a streamed body", async () => {
  let pulls = 0;
  const body = new ReadableStream({
    pull() { pulls++; throw new Error("Body must not be read"); },
  }, { highWaterMark: 0 });
  const request = new Request("http://localhost/api/sarvam-assist", {
    method: "POST", body, duplex: "half",
  });
  const response = await POST(request);
  assert.equal(response.status, 503);
  assert.equal(request.bodyUsed, false);
  assert.equal(pulls, 0);
});
