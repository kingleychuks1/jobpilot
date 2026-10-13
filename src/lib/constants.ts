export const JOB_STATUSES = [
  "new",
  "shortlisted",
  "drafted",
  "approved",
  "applied",
  "interview",
  "offer",
  "rejected",
  "skipped",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/* ---------- Import from CV ---------- */

// Profile fields the CV import may fill. Matching preferences (locations,
// exclusions, salary, remote, right to work, tone) are deliberately absent.
export const CV_FIELDS = [
  "fullName",
  "email",
  "phone",
  "location",
  "links",
  "headline",
  "summary",
  "skills",
  "experience",
  "education",
  "targetRoles",
] as const;
export type CvField = (typeof CV_FIELDS)[number];
export type CvFields = Record<CvField, string>;

export type ParseCvResult = { ok: true; fields: CvFields } | { ok: false; error: string };

export const CV_EXTENSIONS = [".pdf", ".docx", ".txt"] as const;
// Server side hard limit.
export const CV_MAX_BYTES = 5 * 1024 * 1024;
// Client side limit: Vercel rejects request bodies over about 4.5 MB.
export const CV_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
