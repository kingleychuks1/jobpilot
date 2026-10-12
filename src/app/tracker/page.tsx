import Link from "next/link";
import { desc, inArray } from "drizzle-orm";
import { StatusBadge } from "@/components/Badges";
import { getDb, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

const STAGES = ["applied", "interview", "offer", "rejected"] as const;

export default async function TrackerPage() {
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.jobs)
    .where(inArray(schema.jobs.status, [...STAGES]))
    .orderBy(desc(schema.jobs.appliedAt), desc(schema.jobs.updatedAt));

  const today = new Date().toISOString().slice(0, 10);
  const by = (s: string) => rows.filter((r) => r.status === s).length;
  const total = rows.length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Application tracker</h1>
        <p className="muted text-sm">Everything you have sent, and where it stands.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAGES.map((s) => (
          <div key={s} className="card p-4">
            <p className="muted text-xs font-medium uppercase tracking-wide">{s}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{by(s)}</p>
            <p className="muted text-xs">{total ? Math.round((by(s) / total) * 100) : 0}% of total</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="card muted text-center text-sm">No applications yet. Mark a job as applied and it will show up here.</div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="muted text-left text-xs uppercase tracking-wide">
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="px-4 py-2.5 font-medium">Role</th>
                <th className="px-4 py-2.5 font-medium">Company</th>
                <th className="px-4 py-2.5 font-medium">Applied</th>
                <th className="px-4 py-2.5 font-medium">Follow up</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {rows.map((j) => {
                const due = j.status === "applied" && j.followUpAt && j.followUpAt <= today;
                return (
                  <tr key={j.id}>
                    <td className="px-4 py-2.5">
                      <Link href={`/jobs/${j.id}`} className="font-medium hover:underline">{j.title}</Link>
                    </td>
                    <td className="px-4 py-2.5">{j.company}</td>
                    <td className="px-4 py-2.5 tabular-nums">{j.appliedAt ?? ""}</td>
                    <td className={`px-4 py-2.5 tabular-nums ${due ? "font-semibold text-rose-600 dark:text-rose-400" : ""}`}>
                      {j.status === "applied" ? (j.followUpAt ?? "") : ""}
                      {due ? " (due)" : ""}
                    </td>
                    <td className="px-4 py-2.5"><StatusBadge status={j.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
