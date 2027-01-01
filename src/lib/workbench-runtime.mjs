// Hosted workbench is deliberately off unless the operator opts into a reviewed
// deployment. This is an in-process safety boundary, NOT an OS sandbox or auth.
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

export const PINNED_VERSION = "0.7.0";
export const MAX_SOURCE_BYTES = 300_000;
export const MAX_REQUEST_BYTES = 320_000;
export const MAX_OUTPUT_BYTES = 220_000;
export const TIMEOUT_MS = 25_000;
const MAX_ACTIVE = 2;
let active = 0;
const PRESETS = Object.freeze({
  analyze: ["analyze"],
  "ast-json": ["ast", "--format", "json"],
  "flow-mermaid": ["flow", "--format", "mermaid"],
  "fix-dry-run": ["analyze", "--fix-dry-run", "--max-auto-fix-tier", "B"],
  "stats-graph": ["stats", "--graph"],
});
const netPresets = new Set(["analyze-ai", "analyze-address", "explorer"]);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const fail = (status, error) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const byteLength = (text) => Buffer.byteLength(text, "utf8");

export function runtimeConfig(env = process.env) {
  const bin = env.VYPER_GUARD_BIN;
  if (env.VYPER_GUARD_ENABLE_HOSTED_WORKBENCH !== "1" ||
      typeof bin !== "string" || !path.isAbsolute(bin)) return null;
  return { bin };
}

export function getWorkbenchStatus(env = process.env) {
  return Response.json({
    configured: Boolean(runtimeConfig(env)),
    expectedCliVersion: PINNED_VERSION,
    timeoutMs: TIMEOUT_MS,
    maxSourceBytes: MAX_SOURCE_BYTES,
    maxOutputBytes: MAX_OUTPUT_BYTES,
  }, { headers: { "Cache-Control": "no-store" } });
}

async function readBoundedJson(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? ""))
    return { error: fail(415, "Expected application/json.") };
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_REQUEST_BYTES))
    return { error: fail(413, "Request exceeds the workbench body limit.") };
  if (!request.body) return { error: fail(400, "A JSON body is required.") };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  let timedOut = false;
  const cancel = () => { timedOut = true; void reader.cancel().catch(() => {}); };
  const timer = setTimeout(cancel, 5_000);
  request.signal.addEventListener("abort", cancel, { once: true });
  if (request.signal.aborted) cancel();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (timedOut) return { error: fail(408, "Request body timed out or was cancelled.") };
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) {
        await reader.cancel().catch(() => {});
        return { error: fail(413, "Request exceeds the workbench body limit.") };
      }
      chunks.push(Buffer.from(value));
    }
    return { value: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  } catch {
    return { error: fail(400, "Invalid JSON payload.") };
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

export async function admitWorkbench(request) {
  const read = await readBoundedJson(request);
  if (read.error) return read;
  const body = read.value;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((k) => !["preset", "source", "address", "filename"].includes(k)) ||
      typeof body.preset !== "string" ||
      ["source", "address", "filename"].some((k) => own(body, k) && typeof body[k] !== "string"))
    return { error: fail(400, "Invalid workbench input.") };
  if (netPresets.has(body.preset))
    return { error: fail(503, "Network and AI presets are unavailable in the local-analysis workbench.") };
  if (!own(PRESETS, body.preset))
    return { error: fail(400, "Unsupported command preset.") };
  if (typeof body.source !== "string" || !body.source.trim())
    return { error: fail(400, "Vyper source is required.") };
  if (byteLength(body.source) > MAX_SOURCE_BYTES)
    return { error: fail(413, "Vyper source exceeds the workbench limit.") };
  const filename = body.filename || "contract.vy";
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,119}\.vy$/.test(filename))
    return { error: fail(400, "Use a simple .vy filename.") };
  return { input: { preset: body.preset, source: body.source, filename, args: PRESETS[body.preset] }};
}

function childEnv(dir) {
  // Deliberately do not inherit server API keys, Python configuration, or HOME.
  return { PATH: "/usr/bin:/bin", HOME: dir, TMPDIR: dir, LANG: "C.UTF-8",
    PYTHONUTF8: "1", PYTHONNOUSERSITE: "1", PYTHONDONTWRITEBYTECODE: "1", NO_COLOR: "1" };
}

function runChild(bin, args, cwd, signal, deadline, emit = () => {}) {
  return new Promise((resolve) => {
    if (signal.aborted || Date.now() >= deadline)
      return resolve({ stdout: "", stderr: "", exitCode: null, timedOut: true, truncated: false, spawnFailed: false });
    let child;
    let stdout = "", stderr = "", bytes = 0, timedOut = false, truncated = false, spawnFailed = false;
    let settled = false;
    const kill = () => {
      if (!child?.pid) return;
      try {
        if (process.platform !== "win32") process.kill(-child.pid, "SIGKILL");
        else child.kill("SIGKILL");
      } catch { try { child.kill("SIGKILL"); } catch {} }
    };
    const aborted = () => { timedOut = true; kill(); };
    let timer;
    const finish = (exitCode) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", aborted);
      resolve({ stdout, stderr, exitCode, timedOut, truncated, spawnFailed });
    };
    try {
      child = spawn(bin, args, { cwd, env: childEnv(cwd), shell: false,
        detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"] });
    } catch { spawnFailed = true; finish(null); return; }
    signal.addEventListener("abort", aborted, { once: true });
    if (signal.aborted) aborted();
    timer = setTimeout(aborted, Math.max(1, deadline - Date.now()));
    for (const [type, stream] of [["stdout", child.stdout], ["stderr", child.stderr]]) {
      stream.on("data", (chunk) => {
        if (truncated) return;
        const remaining = MAX_OUTPUT_BYTES - bytes;
        const retained = chunk.subarray(0, Math.max(0, remaining));
        bytes += retained.length;
        const text = retained.toString("utf8");
        if (type === "stdout") stdout += text; else stderr += text;
        if (text) emit({ type, chunk: text });
        if (retained.length < chunk.length) { truncated = true; kill(); }
      });
    }
    child.on("error", () => { spawnFailed = true; finish(null); });
    child.on("close", (code) => { kill(); finish(code); });
  });
}

async function execute(config, input, signal, emit = () => {}) {
  const start = Date.now();
  const deadline = start + TIMEOUT_MS;
  let session;
  const command = "vyper-guard " + [...input.args, input.filename].join(" ");
  const unavailable = () => ({ preset: input.preset, command, stdout: "",
    stderr: "", exitCode: null, timedOut: false, truncated: false,
    durationMs: Date.now() - start, error: "Pinned analyzer runtime is unavailable." });
  try {
    session = await fs.mkdtemp(path.join(os.tmpdir(), "vyper-guard-workbench-"));
    const version = await runChild(config.bin, ["--version"], session, signal, Math.min(deadline, Date.now() + 5_000));
    if (version.exitCode !== 0 || version.timedOut || version.truncated ||
        version.stdout.trim() !== "vyper-guard " + PINNED_VERSION)
      return unavailable();
    await fs.writeFile(path.join(session, input.filename), input.source, { mode: 0o600 });
    emit({ type: "meta", command });
    const result = await runChild(config.bin, [...input.args, path.join(session, input.filename)], session, signal, deadline, emit);
    return { preset: input.preset, command, stdout: result.stdout, stderr: result.stderr,
      exitCode: result.exitCode, timedOut: result.timedOut, truncated: result.truncated,
      durationMs: Date.now() - start,
      error: result.spawnFailed ? "Pinned analyzer runtime is unavailable."
        : result.timedOut ? "Command timed out or was cancelled."
        : result.truncated ? "Command output exceeded the limit." : undefined };
  } catch { return unavailable(); }
  finally {
    if (session) await fs.rm(session, { recursive: true, force: true }).catch(() => {});
  }
}

export async function handleWorkbenchPost(request, streaming = false, env = process.env) {
  const config = runtimeConfig(env);
  if (!config) return fail(503, "Hosted workbench is disabled. Install the CLI locally to analyze contracts.");
  if (active >= MAX_ACTIVE) return fail(429, "Workbench is busy. Try again later.");
  active++;
  let handingOff = false;
  try {
    const admitted = await admitWorkbench(request);
    if (admitted.error) return admitted.error;
    if (request.signal.aborted) return fail(400, "Request cancelled.");
    if (!streaming) {
      const result = await execute(config, admitted.input, request.signal);
      return Response.json(result, { status: result.error === "Pinned analyzer runtime is unavailable." ? 503 : 200,
        headers: { "Cache-Control": "no-store" } });
    }
    const abort = new AbortController();
    const onAbort = () => abort.abort();
    request.signal.addEventListener("abort", onAbort, { once: true });
    if (request.signal.aborted) abort.abort();
    let closed = false;
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const emit = (event) => {
          if (closed || abort.signal.aborted) return;
          try { controller.enqueue(encoder.encode(JSON.stringify(event) + "\n")); }
          catch { abort.abort(); }
        };
        void execute(config, admitted.input, abort.signal, emit)
          .then((result) => {
            if (result.error) emit({ type: "error", message: result.error });
            emit({ type: "done", exitCode: result.exitCode, timedOut: result.timedOut,
              truncated: result.truncated, durationMs: result.durationMs });
          })
          .finally(() => {
            active--;
            request.signal.removeEventListener("abort", onAbort);
            if (!closed) { closed = true; try { controller.close(); } catch {} }
          });
      },
      cancel() { closed = true; abort.abort(); },
    });
    handingOff = true;
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
  } finally { if (!handingOff) active--; }
}
