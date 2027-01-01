import releaseCatalog from "./release-catalog.json" with { type: "json" };

export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
export type DetectorMaturity = "supported" | "beta" | "experimental";
export type Detector = {
  key: string;
  severity: Severity;
  title: string;
  description: string;
  maturity: DetectorMaturity;
  category: string;
};

export const catalogProvenance = {
  version: releaseCatalog.version,
  wheel: releaseCatalog.wheel,
  sha256: releaseCatalog.sha256,
  wheelUploadedAt: releaseCatalog.wheelUploadedAt,
  provenance: releaseCatalog.provenance,
};

export const projectFacts = {
  name: "Vyper Guard",
  tagline: "Lightweight static security analyzer for Vyper smart contracts",
  pypiVersion: releaseCatalog.version,
  releaseDate: releaseCatalog.wheelUploadedAt,
  python: releaseCatalog.requiresPython,
  license: "MIT",
  repository: "https://github.com/preethamak/vyper",
  docs: "https://deepwiki.com/preethamak/vyper",
  pypi: "https://pypi.org/project/vyper-guard",
};

export const commands = [
  {
    command: "vyper-guard analyze contract.vy",
    description: "Run deterministic static analysis for a single contract file.",
  },
  {
    command: "vyper-guard analyze contract.vy --format json --output report.json",
    description: "Export machine-readable findings for CI and automation workflows.",
  },
  {
    command: "vyper-guard analyze contract.vy --ai-triage --ai-triage-mode llm --allow-ai-fallback",
    description: "Add advisory AI triage metadata without changing deterministic verdicts.",
  },
  {
    command: "vyper-guard analyze contract.vy --fix-dry-run --max-auto-fix-tier B --fix-report remediation-report.json",
    description: "Preview remediation safely and export a deterministic fix-plan report.",
  },
  {
    command: "vyper-guard ast contract.vy --format json",
    description: "Export parsed contract structure and metadata for machine processing.",
  },
  {
    command: "vyper-guard flow contract.vy --format mermaid",
    description: "Render function/call-flow summaries for architecture review.",
  },
  {
    command: "vyper-guard stats contract.vy --graph",
    description: "Generate structural metrics plus JSON/HTML graph artifacts.",
  },
  {
    command: "vyper-guard analyze-address 0xYourContractAddress --format json",
    description: "Analyze a deployed contract from explorer-verified source and metadata.",
  },
  {
    command: "vyper-guard explorer 0xYourContractAddress --provider auto --format json",
    description: "Fetch verified source, ABI, and contract metadata from explorer providers.",
  },
  {
    command: "vyper-guard agent \"Summarize top risks\" --file contract.vy",
    description: "Run LLM-backed advisory agent mode with optional memory and sandbox context.",
  },
  {
    command: "vyper-guard monitor 0xYourContractAddress --rpc https://rpc.url",
    description: "Run optional live monitoring for deployed contract behavior anomalies.",
  },
  {
    command: "vyper-guard baseline 0xYourContractAddress --rpc https://rpc.url --duration 300 --output baseline.json",
    description: "Create behavioral baseline data for anomaly-aware monitoring.",
  },
  {
    command: "vyper-guard detectors",
    description: "List detector inventory and metadata in the CLI.",
  },
  {
    command: "vyper-guard benchmark ./contracts --format json --min-f1 0.70",
    description: "Run detector-quality benchmark gates on a labeled contract corpus.",
  },
] as const;

const label = (key: string) =>
  key.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

export const detectors: Detector[] = releaseCatalog.detectors.map((entry) => ({
  ...entry,
  severity: entry.severity as Severity,
  maturity: entry.maturity as DetectorMaturity,
  title: label(entry.key),
  category: label(entry.category),
}));
export const compilerAdvisory = releaseCatalog.compilerAdvisory;

export const severityPenalty = releaseCatalog.scoring.severity;
export const failedDetectorPenalty = releaseCatalog.scoring.failedDetector;

// Heuristic grade labels from the 0.7.0 wheel, not a deployment certification.
export const gradeScale = [
  { min: 90, max: 100, grade: "A+", recommendation: "Low detected heuristic risk" },
  { min: 75, max: 89, grade: "A", recommendation: "Limited detected heuristic risk" },
  { min: 60, max: 74, grade: "B", recommendation: "Review recommended" },
  { min: 45, max: 59, grade: "C", recommendation: "Elevated detected heuristic risk" },
  { min: 0, max: 44, grade: "F", recommendation: "High detected heuristic risk" },
] as const;

export const documentationSections = [
  {
    id: "deterministic",
    title: "Deterministic analysis core",
    content:
      "The core scanner is deterministic and file-scoped: parse source, run compiler checks and detectors, then score and grade. This keeps CI decisions reproducible.",
    bullets: [
      "Single-file analysis boundary for `analyze <file>`",
      "25 registered detectors plus separate always-on compiler advisory",
      "Structured CLI, JSON, and Markdown reporting",
      "Stable score/grade model with per-tier deduction caps",
    ],
  },
  {
    id: "advisory",
    title: "Advisory AI and remediation",
    content:
      "AI triage is optional and advisory. It augments prioritization metadata but cannot override detector verdicts. Remediation runs through explicit safety tiers.",
    bullets: [
      "`--ai-triage` adds metadata, not verdict changes",
      "`--allow-ai-fallback` is explicit opt-in",
      "`--fix-dry-run` previews edits before writes",
      "`--max-auto-fix-tier` enforces risk boundaries",
    ],
  },
  {
    id: "deployed",
    title: "Deployed-contract workflows",
    content:
      "Explorer and address analysis extend checks to deployed contracts. Agent mode and monitoring support investigation and runtime operations.",
    bullets: [
      "`explorer` fetches source/ABI/metadata",
      "`analyze-address` evaluates verified source",
      "`agent` provides LLM-backed advisory assistance",
      "`monitor` / `baseline` support runtime anomaly workflows",
    ],
  },
  {
    id: "limits",
    title: "Known boundaries and hardening",
    content:
      "Vyper Guard is one layer in a defense-in-depth workflow. It does not replace formal verification, protocol-level threat modeling, or professional audits.",
    bullets: [
      "Cross-contract and protocol-economic attacks are out of scope",
      "Detector runtime failures apply trust penalties to scoring",
      "Config discovery is trust-boundary hardened",
      "Production use still requires manual review and testing",
    ],
  },
] as const;

export const navLinks = [
  { href: "/", label: "Experience" },
  { href: "/workbench", label: "Workbench" },
  { href: "/docs", label: "Documentation" },
  { href: "/detectors", label: "Detectors" },
  { href: "/dashboard", label: "Live Metrics" },
];

export const severityCounts = detectors.reduce<Record<Severity, number>>(
  (acc, detector) => {
    acc[detector.severity] += 1;
    return acc;
  },
  { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 },
);

export const maturityCounts = detectors.reduce<Record<DetectorMaturity, number>>(
  (acc, detector) => {
    acc[detector.maturity] += 1;
    return acc;
  },
  { supported: 0, beta: 0, experimental: 0 },
);
