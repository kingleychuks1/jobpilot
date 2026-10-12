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
