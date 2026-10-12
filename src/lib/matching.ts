import type { Profile } from "./db/schema";

export interface ScoreInput {
  title: string;
  description: string;
  location: string;
  remote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
}

export interface ScoreResult {
  score: number; // 0 to 100
  reasons: string[];
  excluded: boolean;
}

/** Splits a comma or newline separated field into clean lowercase terms. */
export function splitList(value: string): string[] {
  return (value || "")
    .split(/[\n,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function containsTerm(haystack: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i").test(haystack);
}

export function scoreJob(job: ScoreInput, profile: Profile): ScoreResult {
  const reasons: string[] = [];
  const title = job.title.toLowerCase();
  const text = `${job.title}\n${job.description}`.toLowerCase();

  // Hard exclusions (e.g. "senior director", "unpaid", "commission only")
  const excludes = splitList(profile.excludeKeywords);
  const hit = excludes.find((k) => containsTerm(title, k));
  if (hit) {
    return { score: 0, reasons: [`Excluded: title contains "${hit}"`], excluded: true };
  }

  let score = 0;

  // 1. Title vs target roles (max 40)
  const roles = splitList(profile.targetRoles);
  if (roles.length) {
    const titleTokens = new Set(tokens(job.title));
    let best = 0;
    let bestRole = "";
    for (const role of roles) {
      if (containsTerm(title, role)) {
        best = 1;
        bestRole = role;
        break;
      }
      const rt = tokens(role);
      if (!rt.length) continue;
      const overlap = rt.filter((t) => titleTokens.has(t)).length / rt.length;
      if (overlap > best) {
        best = overlap;
        bestRole = role;
      }
    }
    const pts = Math.round(best * 40);
    score += pts;
    if (best === 1) reasons.push(`Title matches "${bestRole}"`);
    else if (best > 0) reasons.push(`Title partly matches "${bestRole}"`);
    else reasons.push("Title does not match your target roles");
  } else {
    score += 20;
  }

  // 2. Skills found in the posting (max 35)
  const skills = splitList(profile.skills);
  if (skills.length) {
    const matched = skills.filter((s) => containsTerm(text, s));
    const denom = Math.min(skills.length, 8);
    const pts = Math.round(Math.min(1, matched.length / denom) * 35);
    score += pts;
    if (matched.length) reasons.push(`Skills: ${matched.slice(0, 8).join(", ")}`);
    else reasons.push("None of your listed skills appear in the posting");
  } else {
    score += 15;
  }

  // 3. Location (max 15)
  const places = splitList(profile.preferredLocations);
  const loc = job.location.toLowerCase();
  if (job.remote && profile.remoteOk) {
    score += 15;
    reasons.push("Remote friendly");
  } else if (places.length && places.some((p) => loc.includes(p))) {
    score += 15;
    reasons.push(`Location: ${job.location}`);
  } else if (!places.length) {
    score += 10;
  } else {
    reasons.push(`Location may not suit: ${job.location || "unknown"}`);
  }

  // 4. Salary (max 10, can penalise)
  const min = profile.minSalary || 0;
  const top = job.salaryMax ?? job.salaryMin;
  if (min > 0 && top != null && top > 0) {
    // Daily or hourly rates are much smaller numbers; skip judging those.
    if (top < 1000) {
      score += 5;
    } else if (top >= min) {
      score += 10;
      reasons.push(`Salary up to £${top.toLocaleString("en-GB")}`);
    } else {
      score -= 20;
      reasons.push(`Salary below your minimum (£${top.toLocaleString("en-GB")})`);
    }
  } else {
    score += 5;
  }

  return { score: Math.max(0, Math.min(100, score)), reasons, excluded: false };
}

/** For company boards: keep only roles whose title looks relevant at all. */
export function titleIsRelevant(title: string, profile: Profile, extraKeywords: string[] = []): boolean {
  const roles = [...splitList(profile.targetRoles), ...extraKeywords.map((k) => k.toLowerCase())];
  if (!roles.length) return true;
  const t = title.toLowerCase();
  const titleTokens = new Set(tokens(title));
  return roles.some((r) => containsTerm(t, r) || tokens(r).some((tok) => tok.length > 3 && titleTokens.has(tok)));
}
