"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { tailorApplication } from "@/lib/ai";
import type { Provider } from "@/lib/llm";
import { SESSION_COOKIE, sessionToken } from "@/lib/auth";
import type { ParseCvResult } from "@/lib/constants";
import { CvError, parseCvFile } from "@/lib/cv";
import { getDb, schema } from "@/lib/db";
import { JOB_STATUSES, type JobStatus } from "@/lib/db/schema";
import { rescoreAll, runFetch, type FetchSummary } from "@/lib/ingest";
import { fetchReedDetail } from "@/lib/sources/reed";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/* ---------- Auth ---------- */

export async function login(_: string | null, fd: FormData): Promise<string | null> {
  const password = process.env.APP_PASSWORD;
  if (!password) redirect("/");
  if (str(fd, "password") !== password) return "Wrong password.";
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await sessionToken(password), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
  const next = str(fd, "next");
  redirect(next.startsWith("/") ? next : "/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

/* ---------- Profile ---------- */

export async function saveProfile(_: string | null, fd: FormData): Promise<string | null> {
  const db = await getDb();
  await db
    .update(schema.profile)
    .set({
      fullName: str(fd, "fullName"),
      email: str(fd, "email"),
      phone: str(fd, "phone"),
      location: str(fd, "location"),
      links: str(fd, "links"),
      headline: str(fd, "headline"),
      summary: str(fd, "summary"),
      skills: str(fd, "skills"),
      experience: str(fd, "experience"),
      education: str(fd, "education"),
      targetRoles: str(fd, "targetRoles"),
      excludeKeywords: str(fd, "excludeKeywords"),
      preferredLocations: str(fd, "preferredLocations"),
      remoteOk: fd.get("remoteOk") === "on",
      minSalary: Number(str(fd, "minSalary").replace(/[^0-9]/g, "")) || 0,
      rightToWork: str(fd, "rightToWork"),
      writingTone: str(fd, "writingTone"),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.profile.id, 1));
  const n = await rescoreAll();
  revalidatePath("/", "layout");
  return `Saved. Re-scored ${n} open job${n === 1 ? "" : "s"}.`;
}

// Parses an uploaded CV into profile fields. Saves nothing and stores nothing:
// the file is only held in memory for this request.
export async function parseCv(fd: FormData): Promise<ParseCvResult> {
  const file = fd.get("cv");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a CV file first." };
  try {
    return { ok: true, fields: await parseCvFile(file) };
  } catch (e) {
    if (e instanceof CvError) return { ok: false, error: e.message };
    console.error("CV import failed", e);
    return { ok: false, error: "Something went wrong reading your CV. Try again." };
  }
}

/* ---------- Sources ---------- */

export async function addSearch(fd: FormData) {
  const keywords = str(fd, "keywords");
  if (!keywords) return;
  const db = await getDb();
  await db.insert(schema.searches).values({
    keywords,
    location: str(fd, "location"),
    distanceMiles: Number(str(fd, "distanceMiles")) || 15,
  });
  revalidatePath("/sources");
}

export async function toggleSearch(id: number, enabled: boolean) {
  const db = await getDb();
  await db.update(schema.searches).set({ enabled }).where(eq(schema.searches.id, id));
  revalidatePath("/sources");
}

export async function deleteSearch(id: number) {
  const db = await getDb();
  await db.delete(schema.searches).where(eq(schema.searches.id, id));
  revalidatePath("/sources");
}

function parseBoard(input: string, fallbackAts: string): { ats: "greenhouse" | "lever" | "ashby"; slug: string } | null {
  const s = input.trim();
  const patterns: [RegExp, "greenhouse" | "lever" | "ashby"][] = [
    [/greenhouse\.io\/(?:embed\/job_board\?for=)?([\w-]+)/i, "greenhouse"],
    [/lever\.co\/([\w-]+)/i, "lever"],
    [/ashbyhq\.com\/([\w.-]+)/i, "ashby"],
  ];
  for (const [re, ats] of patterns) {
    const m = re.exec(s);
    if (m) return { ats, slug: m[1] };
  }
  if (/^[\w.-]+$/.test(s) && ["greenhouse", "lever", "ashby"].includes(fallbackAts)) {
    return { ats: fallbackAts as "greenhouse" | "lever" | "ashby", slug: s };
  }
  return null;
}

export async function addCompany(_: string | null, fd: FormData): Promise<string | null> {
  const parsed = parseBoard(str(fd, "board"), str(fd, "ats"));
  if (!parsed) return "Paste a Greenhouse, Lever or Ashby careers link, or pick the platform and type the slug.";
  const name = str(fd, "name") || parsed.slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const db = await getDb();
  await db.insert(schema.companies).values({ name, ats: parsed.ats, slug: parsed.slug });
  revalidatePath("/sources");
  return `Added ${name} (${parsed.ats}).`;
}

export async function toggleCompany(id: number, enabled: boolean) {
  const db = await getDb();
  await db.update(schema.companies).set({ enabled }).where(eq(schema.companies.id, id));
  revalidatePath("/sources");
}

export async function deleteCompany(id: number) {
  const db = await getDb();
  await db.delete(schema.companies).where(eq(schema.companies.id, id));
  revalidatePath("/sources");
}

export async function fetchNow(): Promise<FetchSummary> {
  const summary = await runFetch();
  revalidatePath("/", "layout");
  return summary;
}

/* ---------- Jobs ---------- */

function isStatus(s: string): s is JobStatus {
  return (JOB_STATUSES as readonly string[]).includes(s);
}

export async function setStatus(id: number, status: string) {
  if (!isStatus(status)) return;
  const db = await getDb();
  const patch: Partial<typeof schema.jobs.$inferInsert> = { status, updatedAt: new Date().toISOString() };
  if (status === "applied") {
    patch.appliedAt = today();
    patch.followUpAt = addDays(7);
  }
  await db.update(schema.jobs).set(patch).where(eq(schema.jobs.id, id));
  revalidatePath("/", "layout");
}

export async function bulkSetStatus(ids: number[], status: string) {
  if (!isStatus(status) || !ids.length) return;
  const db = await getDb();
  await db
    .update(schema.jobs)
    .set({ status, updatedAt: new Date().toISOString() })
    .where(inArray(schema.jobs.id, ids));
  revalidatePath("/", "layout");
}

export async function generateMaterials(id: number, provider: Provider = "auto"): Promise<{ ok: boolean; message: string }> {
  try {
    const db = await getDb();
    const [job] = await db.select().from(schema.jobs).where(eq(schema.jobs.id, id));
    const [profile] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
    if (!job) return { ok: false, message: "Job not found." };

    // Reed search results only carry a snippet, so pull the full advert first.
    if (job.source === "reed" && job.description.length < 600) {
      const full = await fetchReedDetail(job.externalId).catch(() => null);
      if (full) {
        job.description = full;
        await db.update(schema.jobs).set({ description: full }).where(eq(schema.jobs.id, id));
      }
    }

    const out = await tailorApplication(job, profile, provider);
    const notes = job.notes.includes("AI fit notes:")
      ? job.notes.replace(/AI fit notes:[\s\S]*$/, `AI fit notes:\n${out.fitNotes}`)
      : [job.notes, `AI fit notes:\n${out.fitNotes}`].filter(Boolean).join("\n\n");

    await db
      .update(schema.jobs)
      .set({
        coverLetter: out.coverLetter,
        cvBullets: out.cvBullets,
        notes,
        status: ["new", "shortlisted"].includes(job.status) ? "drafted" : job.status,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.jobs.id, id));
    revalidatePath("/", "layout");
    const by = out.provider === "freellm"
      ? `Draft ready, written by a free model (${out.model}). For anything you send, run "Final pass with Claude".`
      : "Draft ready, written by Claude. Review and edit before you apply.";
    return { ok: true, message: by };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Something went wrong." };
  }
}

export async function saveJob(id: number, _: string | null, fd: FormData): Promise<string | null> {
  const db = await getDb();
  const status = str(fd, "status");
  await db
    .update(schema.jobs)
    .set({
      coverLetter: str(fd, "coverLetter"),
      cvBullets: str(fd, "cvBullets"),
      notes: str(fd, "notes"),
      followUpAt: str(fd, "followUpAt") || null,
      ...(isStatus(status) ? { status } : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.jobs.id, id));
  revalidatePath("/", "layout");
  return "Saved.";
}

export async function snoozeFollowUp(id: number) {
  const db = await getDb();
  await db
    .update(schema.jobs)
    .set({ followUpAt: addDays(7) })
    .where(and(eq(schema.jobs.id, id)));
  revalidatePath("/", "layout");
}
