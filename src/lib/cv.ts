import mammoth from "mammoth";
import { stripDashes } from "./ai";
import { CV_FIELDS, CV_MAX_BYTES, type CvFields } from "./constants";

// Thrown for problems the user can act on. The message is shown in the UI as is.
export class CvError extends Error {}

const TOOL_NAME = "save_cv_profile";
// Far more text than any real CV; stops a huge .txt blowing the context window.
const MAX_TEXT_CHARS = 150_000;

const SYSTEM_PROMPT = `You turn a candidate's CV into structured profile fields for a UK job search tool.

Rules:
- Use ONLY information that appears in the CV. Never invent, infer or embellish employers, job titles, dates, numbers, qualifications, skills, links or contact details.
- If the CV does not contain the information for a field, return "" for that field.
- British English spelling for anything you write yourself (headline, summary). Keep names, products, employers and qualification titles as written.
- Never use em dashes or en dashes. Use commas, colons, full stops or parentheses. Write date ranges as "Mar 2021 to Present" or "2019 to 2021".
- Always respond by calling the ${TOOL_NAME} tool exactly once with every field. Do not reply with plain text.

Field formats:
- fullName, email, phone: exactly as written in the CV.
- location: where the candidate lives (town or city, plus country if given).
- links: comma separated URLs or profiles found in the CV (portfolio, GitHub, LinkedIn and so on).
- headline: one line, under 12 words, describing who they are professionally, based on their recent roles. No full stop.
- summary: 2 to 4 sentences in the first person ("I ..."), drawn only from the CV.
- skills: comma separated list of the hard skills, tools, languages, frameworks and methods named in the CV, using the wording common in job adverts (for example "JavaScript" rather than "JS"). No duplicates.
- experience: plain text, one block per role, most recent first, with a blank line between blocks. The first line of each block is "Role, Company, Dates". Then each responsibility or achievement on its own line starting with "- ". Keep every real number, metric and outcome. Do not merge or drop roles.
- education: same block format. The first line is "Qualification, Institution, Dates", followed by "- " lines for grades, modules or honours. Certifications get their own blocks.
- targetRoles: 3 to 5 comma separated job titles the CV clearly supports, based on titles actually held and skills actually shown. Do not aim more senior than the evidence supports.`;

const FIELD_DESCRIPTIONS: Record<keyof CvFields, string> = {
  fullName: "Full name",
  email: "Email address",
  phone: "Phone number",
  location: "Where the candidate lives",
  links: "Comma separated links",
  headline: "One line professional headline",
  summary: "2 to 4 sentence first person summary",
  skills: "Comma separated skills",
  experience: "Roles as blocks: 'Role, Company, Dates' line then '- ' bullets",
  education: "Qualifications as blocks: 'Qualification, Institution, Dates' line then '- ' bullets",
  targetRoles: "3 to 5 comma separated role titles",
};

const TOOL = {
  name: TOOL_NAME,
  description: "Save the profile fields extracted from the candidate's CV. Use \"\" for anything the CV does not contain.",
  strict: true,
  input_schema: {
    type: "object",
    properties: Object.fromEntries(CV_FIELDS.map((k) => [k, { type: "string", description: FIELD_DESCRIPTIONS[k] }])),
    required: [...CV_FIELDS],
    additionalProperties: false,
  },
};

type CvKind = "pdf" | "docx" | "txt";

function detectKind(file: File): CvKind | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return "pdf";
  if (name.endsWith(".docx") || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "docx";
  if (name.endsWith(".txt") || file.type === "text/plain") return "txt";
  return null;
}

function checkText(text: string): string {
  const t = text.trim();
  if (t.length < 50) throw new CvError("We could not find any readable text in that file. If it is a scanned image, export it as a PDF with selectable text or a .docx and try again.");
  if (t.length > MAX_TEXT_CHARS) throw new CvError("That file has far more text than a CV. Upload just your CV and try again.");
  return t;
}

// Builds the user message content. The file only ever lives in memory here.
async function cvContent(file: File, kind: CvKind): Promise<unknown[]> {
  const buf = Buffer.from(await file.arrayBuffer());
  const ask = { type: "text", text: `Here is my CV. Extract it into the profile fields using the ${TOOL_NAME} tool.` };

  if (kind === "pdf") {
    if (buf.subarray(0, 5).toString("latin1") !== "%PDF-") throw new CvError("That file does not look like a valid PDF.");
    return [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: buf.toString("base64") } }, ask];
  }

  let text: string;
  if (kind === "docx") {
    if (buf.subarray(0, 2).toString("latin1") !== "PK") throw new CvError("That file does not look like a valid .docx. Older .doc files are not supported, so save it as .docx or PDF.");
    try {
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    } catch {
      throw new CvError("We could not open that .docx. It may be damaged or password protected. Try saving it again or uploading a PDF.");
    }
  } else {
    text = buf.toString("utf8");
  }
  return [{ type: "text", text: `<cv>\n${checkText(text)}\n</cv>` }, ask];
}

function apiErrorMessage(status: number, body: string): string {
  if (status === 401 || status === 403) return "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY.";
  if (status === 413) return "That file is too large for the AI service. Try a smaller file.";
  if (status === 429 || status === 529 || status >= 500) return "The AI service is busy right now. Wait a moment and try again.";
  if (status === 400 && /pdf|document/i.test(body)) return "The AI service could not read that PDF. It may be password protected or damaged. Try exporting it again or uploading a .docx.";
  return `The AI service returned an error (${status}). Try again.`;
}

export async function parseCvFile(file: File): Promise<CvFields> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new CvError("ANTHROPIC_API_KEY is not set. Add it to your environment variables to import a CV.");

  if (file.size === 0) throw new CvError("That file is empty.");
  if (file.size > CV_MAX_BYTES) throw new CvError("That file is over 5 MB. Upload a smaller version of your CV.");
  const kind = detectKind(file);
  if (!kind) throw new CvError("Upload a .pdf, .docx or .txt file.");

  const content = await cvContent(file, kind);

  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
        max_tokens: 16000,
        system: SYSTEM_PROMPT,
        tools: [TOOL],
        // Current models reject a forced tool_choice, so the prompt asks for the
        // tool and strict mode guarantees the input matches the schema.
        tool_choice: { type: "auto", disable_parallel_tool_use: true },
        messages: [{ role: "user", content }],
      }),
      signal: AbortSignal.timeout(110_000),
    });
  } catch (e) {
    console.error("CV import request failed", e);
    throw new CvError("Could not reach the AI service (it may have timed out). Try again.");
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`CV import: Anthropic API error ${res.status}: ${body.slice(0, 500)}`);
    throw new CvError(apiErrorMessage(res.status, body));
  }

  const data = (await res.json()) as {
    stop_reason: string;
    content: { type: string; name?: string; input?: Record<string, unknown> }[];
  };
  if (data.stop_reason === "refusal") throw new CvError("The AI declined to process that file. Check it is your CV and try again.");
  const call = data.content.find((c) => c.type === "tool_use" && c.name === TOOL_NAME);
  if (!call?.input) {
    if (data.stop_reason === "max_tokens") throw new CvError("Your CV was too long to process in one go. Try a shorter version.");
    throw new CvError("The AI did not return the profile fields. Try again.");
  }

  const input = call.input;
  const fields = Object.fromEntries(
    CV_FIELDS.map((k) => [k, typeof input[k] === "string" ? stripDashes(input[k]).trim() : ""]),
  ) as CvFields;

  if (CV_FIELDS.every((k) => !fields[k])) {
    throw new CvError("We could not find any CV details in that file. If it is a scanned image, export it as a PDF with selectable text or a .docx and try again.");
  }
  return fields;
}
