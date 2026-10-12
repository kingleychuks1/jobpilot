import { fetchJson, htmlToText, looksRemote, type NormalizedJob, type SearchQuery } from "./types";

// Reed Jobseeker API: https://www.reed.co.uk/developers/jobseeker
// Auth is HTTP Basic with the API key as the username and an empty password.

interface ReedResult {
  jobId: number;
  employerName: string;
  jobTitle: string;
  locationName: string;
  minimumSalary: number | null;
  maximumSalary: number | null;
  date: string; // dd/mm/yyyy
  jobDescription: string;
  jobUrl: string;
}

function ukDateToIso(d: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d || "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

export async function fetchReed(q: SearchQuery): Promise<NormalizedJob[]> {
  const key = process.env.REED_API_KEY;
  if (!key) return [];
  const params = new URLSearchParams({
    keywords: q.keywords,
    resultsToTake: "100",
  });
  if (q.location) {
    params.set("locationName", q.location);
    params.set("distanceFromLocation", String(q.distanceMiles || 15));
  }
  const auth = Buffer.from(`${key}:`).toString("base64");
  const data = await fetchJson<{ results: ReedResult[] }>(
    `https://www.reed.co.uk/api/1.0/search?${params}`,
    { headers: { Authorization: `Basic ${auth}` } },
  );
  return (data.results || []).map((r) => {
    const description = htmlToText(r.jobDescription);
    return {
      source: "reed",
      externalId: String(r.jobId),
      title: r.jobTitle,
      company: r.employerName || "",
      location: r.locationName || "",
      remote: looksRemote(r.jobTitle, r.locationName, description),
      salaryMin: r.minimumSalary ? Math.round(r.minimumSalary) : null,
      salaryMax: r.maximumSalary ? Math.round(r.maximumSalary) : null,
      url: r.jobUrl,
      description,
      postedAt: ukDateToIso(r.date),
    };
  });
}

/** Reed search results only include a snippet; this pulls the full description for one job. */
export async function fetchReedDetail(jobId: string): Promise<string | null> {
  const key = process.env.REED_API_KEY;
  if (!key) return null;
  const auth = Buffer.from(`${key}:`).toString("base64");
  const data = await fetchJson<{ jobDescription?: string }>(
    `https://www.reed.co.uk/api/1.0/jobs/${encodeURIComponent(jobId)}`,
    { headers: { Authorization: `Basic ${auth}` } },
  );
  return data.jobDescription ? htmlToText(data.jobDescription) : null;
}
