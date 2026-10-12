import { desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { scoreJob, titleIsRelevant } from "./matching";
import { fetchAdzuna } from "./sources/adzuna";
import { fetchCompanyBoard } from "./sources/ats";
import { fetchReed } from "./sources/reed";
import type { NormalizedJob } from "./sources/types";

export interface FetchSummary {
  found: number;
  inserted: number;
  errors: string[];
}

function dedupeKey(title: string, company: string): string {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return `${norm(title)}|${norm(company)}`;
}

export async function runFetch(): Promise<FetchSummary> {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
  const searches = await db.select().from(schema.searches).where(eq(schema.searches.enabled, true));
  const companies = await db.select().from(schema.companies).where(eq(schema.companies.enabled, true));

  const errors: string[] = [];
  const collected: NormalizedJob[] = [];

  // Keyword searches across the job APIs
  const searchTasks = searches.flatMap((s) => {
    const q = { keywords: s.keywords, location: s.location, distanceMiles: s.distanceMiles };
    return [
      fetchReed(q).catch((e: Error) => {
        errors.push(`Reed "${s.keywords}": ${e.message}`);
        return [] as NormalizedJob[];
      }),
      fetchAdzuna(q).catch((e: Error) => {
        errors.push(`Adzuna "${s.keywords}": ${e.message}`);
        return [] as NormalizedJob[];
      }),
    ];
  });

  // Company career boards, filtered to relevant titles
  const searchKeywords = searches.map((s) => s.keywords);
  const companyTasks = companies.map((c) =>
    fetchCompanyBoard(c.ats, c.slug, c.name)
      .then((list) => list.filter((j) => titleIsRelevant(j.title, profile, searchKeywords)))
      .catch((e: Error) => {
        errors.push(`${c.name} (${c.ats}): ${e.message}`);
        return [] as NormalizedJob[];
      }),
  );

  for (const list of await Promise.all([...searchTasks, ...companyTasks])) collected.push(...list);

  if (!process.env.REED_API_KEY && !process.env.ADZUNA_APP_ID && searches.length) {
    errors.push("No job API keys set. Add REED_API_KEY and/or ADZUNA_APP_ID + ADZUNA_APP_KEY.");
  }

  // Skip anything we already have, by exact source id or by same title + company
  const existing = await db
    .select({ title: schema.jobs.title, company: schema.jobs.company })
    .from(schema.jobs)
    .where(sql`${schema.jobs.createdAt} > datetime('now', '-90 days')`);
  const seen = new Set(existing.map((e) => dedupeKey(e.title, e.company)));

  let inserted = 0;
  for (const job of collected) {
    const key = dedupeKey(job.title, job.company);
    if (seen.has(key)) continue;
    seen.add(key);

    const result = scoreJob(job, profile);
    const rows = await db
      .insert(schema.jobs)
      .values({
        ...job,
        score: result.score,
        scoreReasons: JSON.stringify(result.reasons),
        status: result.excluded ? "skipped" : "new",
      })
      .onConflictDoNothing()
      .returning({ id: schema.jobs.id });
    inserted += rows.length;
  }

  await db.insert(schema.fetchRuns).values({
    found: collected.length,
    inserted,
    errors: JSON.stringify(errors),
  });

  return { found: collected.length, inserted, errors };
}

/** Re-scores every open job, e.g. after you edit your profile. */
export async function rescoreAll(): Promise<number> {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
  const open = await db
    .select()
    .from(schema.jobs)
    .where(sql`${schema.jobs.status} IN ('new', 'shortlisted', 'skipped')`);
  for (const job of open) {
    const r = scoreJob(job, profile);
    // Only revive jobs that were auto-excluded; leave ones you skipped by hand alone.
    const wasAutoExcluded = job.status === "skipped" && job.scoreReasons.includes("Excluded:");
    let status = job.status;
    if (r.excluded && job.status === "new") status = "skipped";
    else if (!r.excluded && wasAutoExcluded) status = "new";
    if (job.status === "skipped" && !wasAutoExcluded) continue;
    await db
      .update(schema.jobs)
      .set({ score: r.score, scoreReasons: JSON.stringify(r.reasons), status })
      .where(eq(schema.jobs.id, job.id));
  }
  return open.length;
}

export async function lastRun() {
  const db = await getDb();
  const [run] = await db.select().from(schema.fetchRuns).orderBy(desc(schema.fetchRuns.id)).limit(1);
  return run ?? null;
}
