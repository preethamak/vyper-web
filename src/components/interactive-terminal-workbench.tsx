"use client";

import { useState } from "react";
import { TerminalSquare } from "lucide-react";
import { workbenchCommands } from "@/lib/workbench-commands";

export function InteractiveTerminalWorkbench() {
  const [selectedId, setSelectedId] = useState(workbenchCommands[0]?.id ?? "analyze");
  const selected = workbenchCommands.find((command) => command.id === selectedId) ?? workbenchCommands[0];

  return (
    <section className="mx-auto w-full max-w-7xl px-3 pb-16 pt-8 sm:px-6 lg:px-10">
      <div className="surface-shell relative overflow-hidden rounded-[1.8rem] p-5 sm:p-7">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-r from-cyan-400/15 via-transparent to-amber-400/15" />
        <p className="section-kicker">CLI command reference</p>
        <h1 className="section-title mt-2 text-3xl sm:text-4xl">Run Vyper Guard locally</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-700 sm:text-base">
          Hosted execution is temporarily disabled while its security boundary is completed.
          This page is reference-only: it does not collect or send contract source or addresses.
          Keep your contracts in your own CLI environment.
        </p>
        <div className="mt-4 rounded-xl border-2 border-slate-900 bg-white p-4">
          <p className="text-sm font-semibold text-slate-900">Install the current supported CLI</p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-cyan-200">pip install vyper-guard==0.7.0</pre>
          <p className="mt-2 text-xs text-slate-600">
            Select a command below and replace example paths or addresses in your local terminal.
          </p>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {workbenchCommands.map((command) => {
            const active = command.id === selected?.id;
            return (
              <button
                type="button"
                key={command.id}
                aria-pressed={active}
                onClick={() => setSelectedId(command.id)}
                className={`rounded-xl border-2 p-3 text-left transition ${
                  active
                    ? "border-cyan-600 bg-cyan-50 shadow-[4px_4px_0_#0f172a]"
                    : "border-slate-900 bg-white hover:border-cyan-700"
                }`}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{command.label}</p>
                <p className="mt-1 break-all font-mono text-xs text-slate-800">{command.command}</p>
                <p className="mt-2 text-xs text-slate-600">{command.description}</p>
                <div className="mt-2 flex gap-1">
                  <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-600">
                    {command.input}
                  </span>
                  <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-600">
                    Local reference
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      <article className="surface-card mt-6 min-w-0 rounded-[1.4rem] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
            <TerminalSquare className="h-4 w-4" /> {selected?.label}
          </p>
          <button type="button" disabled className="rounded-full border border-slate-300 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-600">
            Hosted execution disabled
          </button>
        </div>
        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all rounded-xl border-2 border-slate-900 bg-slate-950 px-3 py-2 font-mono text-xs text-cyan-200">{selected?.command}</pre>
        <p className="mt-3 text-sm text-slate-600">{selected?.description}</p>
        <p className="mt-3 text-xs text-slate-500">No command is executed by this website. No scan result is produced here.</p>
      </article>
    </section>
  );
}
