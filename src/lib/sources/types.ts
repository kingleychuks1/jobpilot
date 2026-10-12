export interface NormalizedJob {
  source: string;
  externalId: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  url: string;
  description: string;
  postedAt: string | null;
}

export interface SearchQuery {
  keywords: string;
  location: string;
  distanceMiles: number;
}

/** Turns HTML (or HTML-escaped HTML, as Greenhouse returns) into readable plain text. */
export function htmlToText(input: string): string {
  if (!input) return "";
  let s = input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
  s = s
    .replace(/<\s*(br|\/p|\/li|\/h[1-6]|\/div)\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n");
  return s.trim();
}

export function looksRemote(...parts: (string | null | undefined)[]): boolean {
  return parts.some((p) => !!p && /\bremote\b|work from home|\bwfh\b/i.test(p));
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { Accept: "application/json", "User-Agent": "JobPilot/0.1", ...(init?.headers || {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText} from ${new URL(url).host}: ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}
