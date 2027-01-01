import { DashboardCharts } from "@/components/dashboard-charts";
import { IntelStrip } from "@/components/intel-strip";
import { DashboardActionButtons } from "@/components/dashboard-action-buttons";
import { catalogProvenance } from "@/lib/vyper-data";
import { fetchProjectIntel } from "@/lib/live-intel";

export default async function DashboardPage() {
  const intel = await fetchProjectIntel();

  return (
    <main className="pb-20">
      <section className="mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6 lg:px-10">
        <div className="surface-card rounded-xl p-8">
          <p className="text-xs uppercase tracking-[0.22em] text-slate-500">Live Metrics</p>
          <h1 className="mt-3 text-4xl font-bold text-slate-900">Telemetry + analysis dashboard</h1>
          <p className="mt-3 text-slate-700">
            Package telemetry is separate from the static catalog for release {catalogProvenance.version}. Charts describe declared detector severity, maturity and scoring policy, not contract findings or measured detection accuracy.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Download analytics are pulled from Pepy API when <code className="rounded bg-slate-100 px-1 py-0.5">PEPY_API_KEY</code> is configured.
          </p>
          <p className="mt-2 text-xs text-slate-500">Telemetry check attempted: {new Date(intel.fetchedAt).toLocaleString()}</p>

          <p className="mt-2 text-sm text-slate-700">
            {intel.pypi.source === "pypi"
              ? "PyPI reported version: " + intel.pypi.version
              : "PyPI unavailable; catalog snapshot: " + intel.pypi.version}
            {" · Catalog: " + intel.catalogVersion}
            {intel.pypi.source === "pypi" && intel.pypi.version !== intel.catalogVersion
              ? " (catalog has not been updated to the reported release)" : ""}
          </p>
          <DashboardActionButtons />
        </div>
      </section>

      <IntelStrip intel={intel} />

      <DashboardCharts />
    </main>
  );
}
