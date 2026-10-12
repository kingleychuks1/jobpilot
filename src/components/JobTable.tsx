"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { bulkSetStatus } from "@/app/actions";
import { ScoreBadge, formatSalary } from "./Badges";

export interface JobRow {
  id: number;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  score: number;
  scoreReasons: string;
  source: string;
  postedAt: string | null;
  url: string;
  status: string;
}

const ACTIONS: Record<string, { label: string; to: string }[]> = {
  new: [
    { label: "Shortlist", to: "shortlisted" },
    { label: "Skip", to: "skipped" },
  ],
  shortlisted: [
    { label: "Back to new", to: "new" },
    { label: "Skip", to: "skipped" },
  ],
  drafted: [
    { label: "Approve", to: "approved" },
    { label: "Skip", to: "skipped" },
  ],
  approved: [{ label: "Back to drafted", to: "drafted" }],
  skipped: [{ label: "Restore to new", to: "new" }],
};

export function JobTable({ jobs, status }: { jobs: JobRow[]; status: string }) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [pending, start] = useTransition();
  const allSelected = jobs.length > 0 && selected.size === jobs.length;

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const apply = (to: string) =>
    start(async () => {
      await bulkSetStatus([...selected], to);
      setSelected(new Set());
    });

  if (jobs.length === 0) {
    return (
      <div className="card text-center text-sm">
        <p className="muted">Nothing here. Try another tab, or fetch new jobs from the dashboard.</p>
      </div>
    );
  }

  return (
    <div className="card p-0">
      <div className="sticky top-[57px] z-10 flex flex-wrap items-center gap-2 rounded-t-xl border-b border-zinc-200 bg-white/95 px-4 py-2.5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-brand-600"
            checked={allSelected}
            onChange={() => setSelected(allSelected ? new Set() : new Set(jobs.map((j) => j.id)))}
          />
          {selected.size ? `${selected.size} selected` : `${jobs.length} jobs`}
        </label>
        <div className="ml-auto flex gap-2">
          {(ACTIONS[status] || []).map((a) => (
            <button key={a.to} className="btn-secondary px-3 py-1.5" disabled={!selected.size || pending} onClick={() => apply(a.to)}>
              {a.label}
            </button>
          ))}
        </div>
      </div>

      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {jobs.map((j) => {
          const reasons: string[] = safeParse(j.scoreReasons);
          return (
            <li key={j.id} className="flex items-start gap-3 px-4 py-3">
              <input
                type="checkbox"
                className="mt-2 h-4 w-4 shrink-0 accent-brand-600"
                checked={selected.has(j.id)}
                onChange={() => toggle(j.id)}
                aria-label={`Select ${j.title}`}
              />
              <ScoreBadge score={j.score} />
              <div className="min-w-0 flex-1">
                <Link href={`/jobs/${j.id}`} className="font-medium hover:text-brand-600 hover:underline">
                  {j.title}
                </Link>
                <p className="muted text-sm">
                  {[j.company, j.location, j.remote ? "Remote" : "", formatSalary(j.salaryMin, j.salaryMax), j.postedAt]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {reasons.length > 0 && <p className="muted mt-0.5 line-clamp-1 text-xs">{reasons.join(" | ")}</p>}
              </div>
              <span className="muted hidden shrink-0 text-xs sm:block">{j.source.split(":")[0]}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function safeParse(s: string): string[] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
