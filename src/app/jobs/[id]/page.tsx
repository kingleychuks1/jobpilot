import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ScoreBadge, StatusBadge, formatSalary } from "@/components/Badges";
import { JobWorkspace } from "@/components/JobWorkspace";
import { getDb, schema } from "@/lib/db";
import { freeConfigured } from "@/lib/llm";

export const dynamic = "force-dynamic";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const [job] = await db.select().from(schema.jobs).where(eq(schema.jobs.id, Number(id)));
  if (!job) notFound();
  const [profile] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));

  let reasons: string[] = [];
  try {
    reasons = JSON.parse(job.scoreReasons);
  } catch {}

  return (
    <div className="space-y-5">
      <Link href={`/jobs?status=${job.status}`} className="muted text-sm hover:underline">
        &larr; Back to queue
      </Link>

      <div className="flex flex-wrap items-start gap-4">
        <ScoreBadge score={job.score} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
          <p className="muted">
            {[job.company, job.location, job.remote ? "Remote" : "", formatSalary(job.salaryMin, job.salaryMax)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <StatusBadge status={job.status} />
            <span className="muted">Source: {job.source}</span>
            {job.postedAt && <span className="muted">Posted {job.postedAt}</span>}
            {job.appliedAt && <span className="muted">Applied {job.appliedAt}</span>}
          </div>
        </div>
      </div>

      {reasons.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-xs">
          {reasons.map((r) => (
            <li key={r} className="rounded-full border border-zinc-200 px-2.5 py-1 dark:border-zinc-700">
              {r}
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card lg:col-span-2">
          <h2 className="mb-2 font-semibold">Job description</h2>
          <div className="max-h-[70vh] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed">
            {job.description || "No description captured. Open the advert to read it."}
          </div>
        </section>
        <div className="lg:col-span-3">
          <JobWorkspace job={job} hasProfile={!!(profile.fullName && profile.experience)} freeAi={freeConfigured()} />
        </div>
      </div>
    </div>
  );
}
