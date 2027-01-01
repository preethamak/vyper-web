import type { ComponentType } from "react";

type AnalysisSnapshot = {
  command?: string;
  preset?: string;
  durationMs?: number;
  exitCode?: number | null;
  timedOut?: boolean;
  severityCounts?: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  outputExcerpt?: string;
};

type Props = {
  analysis: AnalysisSnapshot | null;
  analysisText: string;
};

export const SarvamAssistPanel: ComponentType<Props> = () => (
  <article className="surface-card min-w-0 rounded-[1.4rem] p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Sarvam Assist</p>
        <h2 className="mt-1 text-lg font-semibold text-slate-900">Multilingual security briefs + voice output</h2>
      </div>
      <div className="rounded-full border-2 border-slate-900 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-700">
        unavailable
      </div>
    </div>
    <p role="status" className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
      Hosted Sarvam Assist is paused until authenticated usage controls are available.
      No analysis or contract excerpts will be sent to Sarvam. The analyzer continues independently.
    </p>
  </article>
);
