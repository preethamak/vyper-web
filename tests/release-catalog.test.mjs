import assert from "node:assert/strict";
import test from "node:test";
import { detectors, severityCounts, maturityCounts, compilerAdvisory, gradeScale, catalogProvenance } from "../src/lib/vyper-data.ts";
import { fetchProjectIntel } from "../src/lib/live-intel.ts";

test("UI catalog uses exact released artifact inventory, not historical samples", () => {
  assert.equal(catalogProvenance.version, "0.7.0");
  assert.equal(catalogProvenance.sha256, "8991e9088897a882d5d5b9237cea0b8dafecbf64d13ad161c5dee843be6fe65d");
  assert.equal(detectors.length, 25);
  assert.equal(new Set(detectors.map(item => item.key)).size, 25);
  assert.deepEqual(severityCounts, { CRITICAL: 2, HIGH: 16, MEDIUM: 5, LOW: 2, INFO: 0 });
  assert.deepEqual(maturityCounts, { supported: 1, beta: 6, experimental: 18 });
  assert.equal(compilerAdvisory.key, "compiler_version_check");
  assert.deepEqual(compilerAdvisory.severities, ["CRITICAL", "HIGH", "INFO"]);
  assert.equal(detectors.some(item => item.key === compilerAdvisory.key), false);
  for (const key of ["oracle_price_manipulation", "missing_slippage_protection", "signature_replay"]) {
    assert.equal(detectors.find(item => item.key === key)?.maturity, "beta");
  }
  assert.equal(gradeScale[0].recommendation, "Low detected heuristic risk");
});

test("telemetry failure retains the catalog fallback and independently available GitHub/PyPIStats", async () => {
  const data = await fetchProjectIntel(async (url) => {
    if (url.includes("pypi.org")) throw new Error("synthetic offline");
    if (url.includes("api.github.com")) return Response.json({ stargazers_count: 12, forks_count: 2 });
    if (url.includes("pypistats")) return Response.json({ data: { last_month: 37 } });
    return new Response(null, { status: 503 });
  });
  assert.equal(data.catalogVersion, "0.7.0");
  assert.equal(data.pypi.source, "catalog");
  assert.equal(data.pypi.version, "0.7.0");
  assert.equal(data.github.source, "github");
  assert.equal(data.github.stars, 12);
  assert.equal(data.downloads.source, "pypistats");
  assert.equal(data.downloads.last30d, 37);
});

test("a reported newer release never changes pinned detector metadata or invents release date", async () => {
  const data = await fetchProjectIntel(async (url) => {
    if (url.includes("pypi.org")) return Response.json({ info: { version: "0.7.1", requires_python: ">=3.10" } });
    return new Response("not JSON", { status: 200 });
  });
  assert.equal(data.pypi.source, "pypi");
  assert.equal(data.pypi.version, "0.7.1");
  assert.equal(data.pypi.releasedAt, null);
  assert.equal(data.catalogVersion, "0.7.0");
  assert.equal(detectors.length, 25);
  assert.equal(data.github.source, "none");
  assert.equal(data.downloads.source, "none");
});

test("Pepy 30-day sum requires complete dates and rejects future/noncanonical dates", async () => {
  const oldKey = process.env.PEPY_API_KEY;
  process.env.PEPY_API_KEY = "synthetic-canary";
  const days = {};
  const now = new Date();
  for (let offset = 1; offset <= 30; offset++) {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() - offset);
    days[date.toISOString().slice(0, 10)] = { "0.7.0": 2 };
  }
  const newest = Object.keys(days)[0];
  const fetchData = (downloads) => fetchProjectIntel(async (url) => {
    if (url.includes("api.pepy.tech")) return Response.json({ total_downloads: 100,
      downloads: { ...downloads, "2999-01-01": { "0.7.0": 999 }, "2025-02-30": { "0.7.0": 999 } } });
    if (url.includes("pypistats")) return Response.json({ data: { last_month: 400 } });
    return new Response(null, { status: 503 });
  });
  try {
    const complete = await fetchData(days);
    assert.equal(complete.downloads.source, "pepy");
    assert.equal(complete.downloads.last30d, 60);
    assert.equal(complete.downloads.latestDate, newest);
    assert.equal(complete.downloads.latestDay, 2);
    const partial = { ...days };
    delete partial[Object.keys(days).at(-1)];
    const incomplete = await fetchData(partial);
    assert.equal(incomplete.downloads.total, 100);
    assert.equal(incomplete.downloads.last30d, null);
    assert.equal(incomplete.downloads.source, "pepy");
  } finally {
    if (oldKey === undefined) delete process.env.PEPY_API_KEY;
    else process.env.PEPY_API_KEY = oldKey;
  }
});
