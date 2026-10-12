import { fetchJson, htmlToText, looksRemote, type NormalizedJob, type SearchQuery } from "./types";

// Adzuna API: https://developer.adzuna.com/docs/search

interface AdzunaResult {
  id: string;
  title: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
  salary_min?: number;
  salary_max?: number;
  redirect_url: string;
  description: string;
  created?: string;
}

export async function fetchAdzuna(q: SearchQuery): Promise<NormalizedJob[]> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return [];
  const country = process.env.ADZUNA_COUNTRY || "gb";
  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    results_per_page: "50",
    what: q.keywords,
    sort_by: "date",
    "content-type": "application/json",
  });
  if (q.location) {
    params.set("where", q.location);
    params.set("distance", String(Math.round((q.distanceMiles || 15) * 1.609)));
  }
  const data = await fetchJson<{ results: AdzunaResult[] }>(
    `https://api.adzuna.com/v1/api/jobs/${country}/search/1?${params}`,
  );
  return (data.results || []).map((r) => {
    const title = htmlToText(r.title);
    const description = htmlToText(r.description);
    const location = r.location?.display_name || "";
    return {
      source: "adzuna",
      externalId: String(r.id),
      title,
      company: r.company?.display_name || "",
      location,
      remote: looksRemote(title, location, description),
      salaryMin: r.salary_min ? Math.round(r.salary_min) : null,
      salaryMax: r.salary_max ? Math.round(r.salary_max) : null,
      url: r.redirect_url,
      description,
      postedAt: r.created ? r.created.slice(0, 10) : null,
    };
  });
}
