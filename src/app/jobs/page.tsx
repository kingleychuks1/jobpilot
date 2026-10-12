import Link from "next/link";
import { and, desc, eq, gte, like, or, type SQL } from "drizzle-orm";
import { JobTable } from "@/components/JobTable";
import { getDb, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "new", label: "New" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "drafted", label: "Drafted" },
  { key: "approved", label: "Approved" },
  { key: "skipped", label: "Skipped" },
];

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; min?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const status = sp.status || "new";
  const min = Number(sp.min ?? 0) || 0;
  const q = (sp.q || "").trim();

  const where: SQL[] = [eq(schema.jobs.status, status)];
  if (min > 0) where.push(gte(schema.jobs.score, min));
  if (q) {
    const pattern = `%${q}%`;
    where.push(or(like(schema.jobs.title, pattern), like(schema.jobs.company, pattern), like(schema.jobs.location, pattern))!);
  }

  const db = await getDb();
  const rows = await db
    .select({
      id: schema.jobs.id,
      title: schema.jobs.title,
      company: schema.jobs.company,
      location: schema.jobs.location,
      remote: schema.jobs.remote,
      salaryMin: schema.jobs.salaryMin,
      salaryMax: schema.jobs.salaryMax,
      score: schema.jobs.score,
      scoreReasons: schema.jobs.scoreReasons,
      source: schema.jobs.source,
      postedAt: schema.jobs.postedAt,
      url: schema.jobs.url,
      status: schema.jobs.status,
    })
    .from(schema.jobs)
    .where(and(...where))
    .orderBy(desc(schema.jobs.score), desc(schema.jobs.postedAt))
    .limit(300);

  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ status, ...(min ? { min: String(min) } : {}), ...(q ? { q } : {}), ...patch });
    return `/jobs?${p}`;
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Review queue</h1>
        <p className="muted text-sm">
          Triage fast: shortlist the good ones in bulk, then open each to generate a tailored draft.
        </p>
      </div>

      <div className="flex flex-wrap gap-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={qs({ status: t.key })}
            className={t.key === status ? "btn-primary px-3 py-1.5" : "btn-secondary px-3 py-1.5"}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <form className="flex flex-wrap items-end gap-2" action="/jobs">
        <input type="hidden" name="status" value={status} />
        <div className="min-w-48 flex-1">
          <label className="label" htmlFor="q">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Title, company or location" className="input" />
        </div>
        <div className="w-32">
          <label className="label" htmlFor="min">Min score</label>
          <select id="min" name="min" defaultValue={String(min)} className="input">
            <option value="0">Any</option>
            <option value="30">30+</option>
            <option value="50">50+</option>
            <option value="70">70+</option>
          </select>
        </div>
        <button className="btn-secondary">Filter</button>
      </form>

      <JobTable jobs={rows} status={status} />
    </div>
  );
}
