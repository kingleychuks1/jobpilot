import Link from "next/link";
import { and, desc, eq, isNotNull, lte, sql } from "drizzle-orm";
import { ScoreBadge, formatSalary } from "@/components/Badges";
import { FetchButton } from "@/components/FetchButton";
import { getDb, schema } from "@/lib/db";
import { lastRun } from "@/lib/ingest";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const db = await getDb();
  const counts = await db
    .select({ status: schema.jobs.status, n: sql<number>`count(*)` })
    .from(schema.jobs)
    .groupBy(schema.jobs.status);
  const c = Object.fromEntries(counts.map((r) => [r.status, Number(r.n)])) as Record<string, number>;

  const topNew = await db
    .select()
    .from(schema.jobs)
    .where(eq(schema.jobs.status, "new"))
    .orderBy(desc(schema.jobs.score))
    .limit(6);

  const today = new Date().toISOString().slice(0, 10);
  const followUps = await db
    .select()
    .from(schema.jobs)
    .where(and(eq(schema.jobs.status, "applied"), isNotNull(schema.jobs.followUpAt), lte(schema.jobs.followUpAt, today)))
    .orderBy(schema.jobs.followUpAt)
    .limit(8);

  const appliedThisWeek = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.jobs)
    .where(sql`${schema.jobs.appliedAt} >= date('now', '-7 days')`);

  const [profile] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
  const searchCount = await db.select({ n: sql<number>`count(*)` }).from(schema.searches);
  const run = await lastRun();

  const applied = (c.applied ?? 0) + (c.interview ?? 0) + (c.offer ?? 0) + (c.rejected ?? 0);
  const responses = (c.interview ?? 0) + (c.offer ?? 0);
  const responseRate = applied ? Math.round((responses / applied) * 100) : 0;

  const needsSetup = !profile.fullName || !profile.targetRoles || Number(searchCount[0].n) === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {profile.fullName ? `Hi ${profile.fullName.split(" ")[0]}` : "Welcome to JobPilot"}
          </h1>
          <p className="muted text-sm">
            {run ? `Last fetch ${run.startedAt} UTC: ${run.inserted} new of ${run.found} found.` : "No jobs fetched yet."}
          </p>
        </div>
        <FetchButton />
      </div>

      {needsSetup && (
        <div className="card border-brand-500/40 bg-brand-50 dark:bg-brand-700/10">
          <h2 className="font-semibold">Get set up in 3 steps</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li className={profile.fullName && profile.targetRoles ? "line-through opacity-60" : ""}>
              Fill in your <Link className="text-brand-600 underline" href="/profile">profile</Link>: experience, skills and target roles.
            </li>
            <li className={Number(searchCount[0].n) > 0 ? "line-through opacity-60" : ""}>
              Add searches and company boards on <Link className="text-brand-600 underline" href="/sources">Sources</Link>.
            </li>
            <li>Press &ldquo;Fetch new jobs&rdquo;, then work through your queue.</li>
          </ol>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="New to review" value={c.new ?? 0} href="/jobs?status=new" />
        <Stat label="Drafts to approve" value={(c.drafted ?? 0) + (c.shortlisted ?? 0)} href="/jobs?status=drafted" />
        <Stat label="Applied (7 days)" value={Number(appliedThisWeek[0].n)} href="/tracker" />
        <Stat label="Response rate" value={`${responseRate}%`} href="/tracker" sub={`${responses} of ${applied}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Best new matches</h2>
            <Link href="/jobs" className="text-sm text-brand-600 hover:underline">Open queue</Link>
          </div>
          {topNew.length === 0 ? (
            <p className="muted text-sm">Nothing new yet. Fetch jobs to fill your queue.</p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {topNew.map((j) => (
                <li key={j.id}>
                  <Link href={`/jobs/${j.id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                    <ScoreBadge score={j.score} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{j.title}</p>
                      <p className="muted truncate text-sm">
                        {[j.company, j.location, formatSalary(j.salaryMin, j.salaryMax)].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="mb-3 font-semibold">Follow-ups due</h2>
          {followUps.length === 0 ? (
            <p className="muted text-sm">No follow-ups due today.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {followUps.map((j) => (
                <li key={j.id}>
                  <Link href={`/jobs/${j.id}`} className="block hover:underline">
                    <span className="font-medium">{j.company || j.title}</span>
                    <span className="muted"> · due {j.followUpAt}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, href, sub }: { label: string; value: number | string; href: string; sub?: string }) {
  return (
    <Link href={href} className="card block p-4 transition hover:border-brand-500/50">
      <p className="muted text-xs font-medium uppercase tracking-wide">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="muted text-xs">{sub}</p>}
    </Link>
  );
}
