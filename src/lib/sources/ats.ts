import { fetchJson, htmlToText, looksRemote, type NormalizedJob } from "./types";

// Public job board endpoints used by many startups and scale-ups.
// No API key needed. You add companies by their board "slug", e.g.
//   Greenhouse: boards.greenhouse.io/<slug>
//   Lever:      jobs.lever.co/<slug>
//   Ashby:      jobs.ashbyhq.com/<slug>

export type AtsKind = "greenhouse" | "lever" | "ashby";

interface GreenhouseJob {
  id: number;
  title: string;
  location?: { name?: string };
  absolute_url: string;
  content?: string;
  updated_at?: string;
  first_published?: string;
}

interface LeverPosting {
  id: string;
  text: string;
  categories?: { location?: string; commitment?: string; team?: string };
  hostedUrl: string;
  descriptionPlain?: string;
  additionalPlain?: string;
  lists?: { text: string; content: string }[];
  createdAt?: number;
  workplaceType?: string;
  salaryRange?: { min?: number; max?: number };
}

interface AshbyJob {
  id: string;
  title: string;
  location?: string;
  isRemote?: boolean;
  workplaceType?: string;
  jobUrl: string;
  descriptionPlain?: string;
  descriptionHtml?: string;
  publishedAt?: string;
  isListed?: boolean;
}

async function greenhouse(slug: string, company: string): Promise<NormalizedJob[]> {
  const data = await fetchJson<{ jobs: GreenhouseJob[] }>(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`,
  );
  return (data.jobs || []).map((j) => {
    const description = htmlToText(j.content || "");
    const location = j.location?.name || "";
    return {
      source: `greenhouse:${slug}`,
      externalId: String(j.id),
      title: j.title,
      company,
      location,
      remote: looksRemote(j.title, location),
      salaryMin: null,
      salaryMax: null,
      url: j.absolute_url,
      description,
      postedAt: (j.first_published || j.updated_at || "").slice(0, 10) || null,
    };
  });
}

async function lever(slug: string, company: string): Promise<NormalizedJob[]> {
  const data = await fetchJson<LeverPosting[]>(
    `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`,
  );
  return (data || []).map((p) => {
    const lists = (p.lists || []).map((l) => `${l.text}\n${htmlToText(l.content)}`).join("\n\n");
    const description = [p.descriptionPlain, lists, p.additionalPlain].filter(Boolean).join("\n\n");
    const location = p.categories?.location || "";
    return {
      source: `lever:${slug}`,
      externalId: p.id,
      title: p.text,
      company,
      location,
      remote: p.workplaceType === "remote" || looksRemote(p.text, location),
      salaryMin: p.salaryRange?.min ?? null,
      salaryMax: p.salaryRange?.max ?? null,
      url: p.hostedUrl,
      description,
      postedAt: p.createdAt ? new Date(p.createdAt).toISOString().slice(0, 10) : null,
    };
  });
}

async function ashby(slug: string, company: string): Promise<NormalizedJob[]> {
  const data = await fetchJson<{ jobs: AshbyJob[] }>(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}?includeCompensation=true`,
  );
  return (data.jobs || [])
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const location = j.location || "";
      return {
        source: `ashby:${slug}`,
        externalId: j.id,
        title: j.title,
        company,
        location,
        remote: !!j.isRemote || j.workplaceType === "Remote" || looksRemote(j.title, location),
        salaryMin: null,
        salaryMax: null,
        url: j.jobUrl,
        description: j.descriptionPlain || htmlToText(j.descriptionHtml || ""),
        postedAt: j.publishedAt ? j.publishedAt.slice(0, 10) : null,
      };
    });
}

export async function fetchCompanyBoard(
  ats: AtsKind,
  slug: string,
  company: string,
): Promise<NormalizedJob[]> {
  switch (ats) {
    case "greenhouse":
      return greenhouse(slug, company);
    case "lever":
      return lever(slug, company);
    case "ashby":
      return ashby(slug, company);
  }
}
