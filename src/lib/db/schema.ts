import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export { JOB_STATUSES, type JobStatus } from "../constants";

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  fullName: text("full_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  location: text("location").notNull().default(""),
  links: text("links").notNull().default(""),
  headline: text("headline").notNull().default(""),
  summary: text("summary").notNull().default(""),
  skills: text("skills").notNull().default(""),
  experience: text("experience").notNull().default(""),
  education: text("education").notNull().default(""),
  targetRoles: text("target_roles").notNull().default(""),
  excludeKeywords: text("exclude_keywords").notNull().default(""),
  preferredLocations: text("preferred_locations").notNull().default(""),
  remoteOk: integer("remote_ok", { mode: "boolean" }).notNull().default(true),
  minSalary: integer("min_salary").notNull().default(0),
  rightToWork: text("right_to_work").notNull().default(""),
  writingTone: text("writing_tone").notNull().default("confident, warm, concise"),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const searches = sqliteTable("searches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  keywords: text("keywords").notNull(),
  location: text("location").notNull().default(""),
  distanceMiles: integer("distance_miles").notNull().default(15),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const companies = sqliteTable("companies", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  ats: text("ats", { enum: ["greenhouse", "lever", "ashby"] }).notNull(),
  slug: text("slug").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const jobs = sqliteTable(
  "jobs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    source: text("source").notNull(),
    externalId: text("external_id").notNull(),
    title: text("title").notNull(),
    company: text("company").notNull().default(""),
    location: text("location").notNull().default(""),
    remote: integer("remote", { mode: "boolean" }).notNull().default(false),
    salaryMin: integer("salary_min"),
    salaryMax: integer("salary_max"),
    url: text("url").notNull(),
    description: text("description").notNull().default(""),
    postedAt: text("posted_at"),
    score: real("score").notNull().default(0),
    scoreReasons: text("score_reasons").notNull().default("[]"),
    status: text("status").notNull().default("new"),
    coverLetter: text("cover_letter").notNull().default(""),
    cvBullets: text("cv_bullets").notNull().default(""),
    notes: text("notes").notNull().default(""),
    appliedAt: text("applied_at"),
    followUpAt: text("follow_up_at"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => [uniqueIndex("jobs_source_ext_idx").on(t.source, t.externalId)],
);

export const fetchRuns = sqliteTable("fetch_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  startedAt: text("started_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  found: integer("found").notNull().default(0),
  inserted: integer("inserted").notNull().default(0),
  errors: text("errors").notNull().default("[]"),
});

export type Profile = typeof profile.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
export type Search = typeof searches.$inferSelect;
export type Company = typeof companies.$inferSelect;
