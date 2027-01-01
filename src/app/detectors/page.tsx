import { catalogProvenance, compilerAdvisory, detectors, maturityCounts, severityCounts } from "@/lib/vyper-data";

const severityClass: Record<string, string> = {
  CRITICAL: "bg-red-100 text-red-700 border-red-200",
  HIGH: "bg-orange-100 text-orange-700 border-orange-200",
  MEDIUM: "bg-amber-100 text-amber-700 border-amber-200",
  LOW: "bg-emerald-100 text-emerald-700 border-emerald-200",
  INFO: "bg-sky-100 text-sky-700 border-sky-200",
};

export default function DetectorsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-6 lg:px-10">
      <section className="surface-card rounded-xl p-8">
        <p className="text-xs uppercase tracking-[0.22em] text-slate-500">Published release catalog · {catalogProvenance.version}</p>
        <h1 className="mt-3 text-4xl font-bold text-slate-900">Vyper Guard detector catalog</h1>
        <p className="mt-4 max-w-4xl text-slate-700">
          {detectors.length} registered detectors plus a separate compiler advisory check.
          Severity is the rule's declared baseline, not a measured finding. Maturity is the published
          package's own label, not an independent validation of detector accuracy.
        </p>
        <p className="mt-2 text-sm text-slate-600">
          Source: <a href={"https://pypi.org/project/vyper-guard/" + catalogProvenance.version + "/"} className="underline">PyPI wheel {catalogProvenance.wheel}</a>.
          {" "}{catalogProvenance.provenance}.
        </p>
        <p className="mt-2 break-all font-mono text-xs text-slate-500">SHA-256: {catalogProvenance.sha256}</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(severityCounts).map(([severity, count]) => (
            <article key={severity} className="surface-card-subtle rounded-xl p-3">
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">{severity}</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{count}</p>
            </article>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {Object.entries(maturityCounts).map(([maturity, count]) => (
            <article key={maturity} className="surface-card-subtle rounded-xl p-3">
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">{maturity}</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{count}</p>
            </article>
          ))}
        </div>
        <p className="mt-3 text-sm text-slate-600">Recommended profile: supported and beta detectors. Experimental detectors need additional validation.</p>
      </section>

      <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {detectors.map((detector) => (
          <article key={detector.key} className="surface-card rounded-xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <span className="break-all font-mono text-xs text-slate-500">{detector.key}</span>
              <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${severityClass[detector.severity]}`}>
                {detector.severity}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-slate-900">{detector.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{detector.description}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-slate-900 px-3 py-1 text-xs text-cyan-100">{detector.category}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{detector.maturity}</span>
            </div>
          </article>
        ))}
      </section>
      <section className="surface-card mt-8 rounded-xl p-5">
        <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Always-on advisory · excluded from detector totals</p>
        <h2 className="mt-2 font-mono text-lg font-semibold text-slate-900">{compilerAdvisory.key}</h2>
        <p className="mt-2 text-sm text-slate-600">{compilerAdvisory.description}</p>
        <p className="mt-2 text-sm text-slate-600">Possible severities: {compilerAdvisory.severities.join(", ")}. Not a fixed-severity detector.</p>
      </section>
    </main>
  );
}
