const STATUS_STYLES: Record<string, string> = {
  new: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  shortlisted: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300",
  drafted: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  approved: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300",
  applied: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  interview: "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/40 dark:text-fuchsia-300",
  offer: "bg-green-200 text-green-900 dark:bg-green-800/50 dark:text-green-200",
  rejected: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
  skipped: "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[status] ?? STATUS_STYLES.skipped}`}>
      {status}
    </span>
  );
}

export function ScoreBadge({ score }: { score: number }) {
  const s = Math.round(score);
  const style =
    s >= 70
      ? "bg-emerald-600 text-white"
      : s >= 45
        ? "bg-amber-500 text-white"
        : "bg-zinc-300 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200";
  return (
    <span title="Match score" className={`inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-md text-sm font-semibold tabular-nums ${style}`}>
      {s}
    </span>
  );
}

export function formatSalary(min: number | null, max: number | null): string {
  if (!min && !max) return "";
  const f = (n: number) => (n >= 1000 ? `£${Math.round(n / 1000)}k` : `£${n}`);
  if (min && max && min !== max) return `${f(min)} to ${f(max)}`;
  return f((max || min)!);
}
