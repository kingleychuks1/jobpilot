import type { Job, Profile } from "./db/schema";

export interface TailoredMaterials {
  coverLetter: string;
  cvBullets: string;
  fitNotes: string;
}

const SYSTEM_PROMPT = `You are an expert UK career coach who writes tailored job applications.

Rules:
- Use ONLY facts from the candidate profile. Never invent employers, dates, numbers, qualifications or skills.
- If the role needs something the candidate lacks, do not claim it; mention it in fitNotes instead.
- British English spelling.
- Never use em dashes or en dashes. Use commas, colons, full stops or parentheses instead.
- Avoid cliches such as "I am writing to express my interest", "passionate", "dynamic", "synergy", "leverage".
- Cover letter: 180 to 280 words, 3 or 4 short paragraphs, specific to this company and role, signed with the candidate's name. No address block, no date.
- CV bullets: 5 to 7 bullets, each starting with "- ", rewritten from the candidate's real experience to mirror the job's language and priorities. Lead with impact.
- fitNotes: 2 to 4 short lines on strengths for this role and any gaps to be ready for at interview.

Respond with ONLY a JSON object: {"coverLetter": string, "cvBullets": string, "fitNotes": string}`;

function profileBlock(p: Profile): string {
  return [
    `Name: ${p.fullName}`,
    p.headline && `Headline: ${p.headline}`,
    p.location && `Location: ${p.location}`,
    p.rightToWork && `Right to work: ${p.rightToWork}`,
    p.summary && `Summary:\n${p.summary}`,
    p.skills && `Skills: ${p.skills}`,
    p.experience && `Experience:\n${p.experience}`,
    p.education && `Education:\n${p.education}`,
    p.links && `Links: ${p.links}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function stripDashes(s: string): string {
  // Belt and braces: replace any em or en dash the model slips in.
  return s.replace(/\s*[\u2014\u2013]\s*/g, ", ").replace(/, ,/g, ",");
}

export async function tailorApplication(job: Job, profile: Profile): Promise<TailoredMaterials> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set. Add it to your environment variables.");
  if (!profile.fullName || !profile.experience) {
    throw new Error("Fill in at least your name and experience on the Profile page first.");
  }

  const userPrompt = `CANDIDATE PROFILE
${profileBlock(profile)}

Preferred tone: ${profile.writingTone || "confident, warm, concise"}

JOB
Title: ${job.title}
Company: ${job.company || "Unknown"}
Location: ${job.location}
Description:
${job.description.slice(0, 12000)}`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      max_tokens: 2000,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Anthropic API error ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as { content: { type: string; text?: string }[] };
  const text = data.content.filter((c) => c.type === "text").map((c) => c.text || "").join("");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("The AI response was not in the expected format. Try again.");

  const parsed = JSON.parse(text.slice(start, end + 1)) as Partial<TailoredMaterials>;
  return {
    coverLetter: stripDashes(parsed.coverLetter || ""),
    cvBullets: stripDashes(parsed.cvBullets || ""),
    fitNotes: stripDashes(parsed.fitNotes || ""),
  };
}
