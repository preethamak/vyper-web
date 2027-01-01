import releaseCatalog from "./release-catalog.json" with { type: "json" };

export type ProjectIntel = {
  catalogVersion: string;
  pypi: {
    source: "pypi" | "catalog";
    version: string;
    requiresPython: string | null;
    releasedAt: string | null;
  };
  downloads: {
    source: "pepy" | "pypistats" | "none";
    total: number | null;
    last30d: number | null;
    latestDay: number | null;
    latestDate: string | null;
  };
  github: {
    source: "github" | "none";
    stars: number | null;
    forks: number | null;
    openIssues: number | null;
    watchers: number | null;
    defaultBranch: string | null;
  };
  fetchedAt: string;
};

type JsonObject = Record<string, unknown>;
const record = (value: unknown): JsonObject =>
  value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
const nonnegative = (value: unknown): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
const nonempty = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value : null;
const validDate = (value: unknown): string | null => {
  const text = nonempty(value);
  return text && Number.isFinite(Date.parse(text)) ? text : null;
};

function sumVersionDownloads(value: unknown): number | null {
  const versions = Object.values(record(value));
  if (versions.length === 0 || versions.some((entry) => nonnegative(entry) === null)) return null;
  return versions.reduce<number>((sum, entry) => sum + Number(entry), 0);
}

function parsePepyStats(value: unknown, now: Date): ProjectIntel["downloads"] | null {
  const data = record(value);
  const total = nonnegative(data.total_downloads);
  if (total === null) return null;
  const byDate = record(data.downloads);
  const today = now.toISOString().slice(0, 10);
  const dates = Object.keys(byDate).filter((date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return false;
    const parsed = new Date(date + "T00:00:00Z");
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
  }).sort().reverse();
  const latestDate = dates[0] ?? null;
  // Require every one of the preceding 30 complete UTC calendar dates.
  // Partial historical coverage is unavailable; don't silently undercount
  // or mix another source into Pepy's total without distinct provenance.
  const cutoff = new Date(now);
  cutoff.setUTCDate(cutoff.getUTCDate() - 30);
  const lower = cutoff.toISOString().slice(0, 10);
  const window = dates.filter((date) => date >= lower && date < today);
  const counts = window.map((date) => sumVersionDownloads(byDate[date]));
  return {
    source: "pepy",
    total,
    last30d: counts.length === 30 && counts.every((count) => count !== null) ?
      counts.reduce<number>((sum, count) => sum + (count ?? 0), 0) : null,
    latestDay: latestDate && latestDate <= today ? sumVersionDownloads(byDate[latestDate]) : null,
    latestDate: latestDate && latestDate <= today ? latestDate : null,
  };
}

// Each source settles independently; one failed fetch or invalid JSON never
// discards other successful telemetry. This timestamp records the attempt,
// not the age of the upstream statistics.
export async function fetchProjectIntel(fetcher: typeof fetch = fetch): Promise<ProjectIntel> {
  const now = new Date();
  const request = async (url: string, headers?: Record<string, string>): Promise<unknown> => {
    try {
      const res = await fetcher(url, { next: { revalidate: 3600 }, headers,
        signal: AbortSignal.timeout(5000) });
      return res.ok ? await res.json() : null;
    } catch { return null; }
  };
  const pepyKey = process.env.PEPY_API_KEY?.trim();
  const [pypiRaw, pepyRaw, pypistatsRaw, githubRaw] = await Promise.all([
    request("https://pypi.org/pypi/vyper-guard/json"),
    pepyKey ? request("https://api.pepy.tech/api/v2/projects/vyper-guard", { "X-API-Key": pepyKey }) : null,
    request("https://pypistats.org/api/packages/vyper-guard/recent"),
    request("https://api.github.com/repos/preethamak/vyper"),
  ]);
  const pypi = record(pypiRaw);
  const info = record(pypi.info);
  const version = nonempty(info.version);
  const release = version ? record(pypi.releases)[version] : null;
  const firstArtifact = Array.isArray(release) ? record(release[0]) : {};
  const github = record(githubRaw);
  const githubAvailable = ["stargazers_count", "forks_count", "open_issues_count", "subscribers_count"].some(
    (key) => nonnegative(github[key]) !== null
  );
  const last30 = nonnegative(record(record(pypistatsRaw).data).last_month);
  return {
    catalogVersion: releaseCatalog.version,
    pypi: version ? {
      source: "pypi", version,
      requiresPython: nonempty(info.requires_python),
      releasedAt: validDate(firstArtifact.upload_time_iso_8601),
    } : {
      source: "catalog", version: releaseCatalog.version,
      requiresPython: releaseCatalog.requiresPython,
      releasedAt: releaseCatalog.wheelUploadedAt,
    },
    downloads: parsePepyStats(pepyRaw, now) ?? {
      source: last30 === null ? "none" : "pypistats",
      total: null, last30d: last30, latestDay: null, latestDate: null,
    },
    github: {
      source: githubAvailable ? "github" : "none",
      stars: nonnegative(github.stargazers_count),
      forks: nonnegative(github.forks_count),
      openIssues: nonnegative(github.open_issues_count),
      watchers: nonnegative(github.subscribers_count),
      defaultBranch: nonempty(github.default_branch),
    },
    fetchedAt: now.toISOString(),
  };
}
