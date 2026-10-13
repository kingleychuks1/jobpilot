"use client";

import { useActionState, useState } from "react";
import { saveProfile } from "@/app/actions";
import { CvImport } from "@/components/CvImport";
import { CV_FIELDS, type CvField, type CvFields } from "@/lib/constants";
import type { Profile } from "@/lib/db/schema";

type Choice = "mine" | "cv";
type Review = { mine: string; cv: string; choice: Choice };
type Bound = { value: string; onChange: (v: string) => void; review?: Review; onChoose: (c: Choice) => void };

export function ProfileForm({ profile: p }: { profile: Profile }) {
  const [msg, action, pending] = useActionState(saveProfile, null);
  // Fields the CV import can fill are controlled so imported values show up.
  // Matching preferences stay uncontrolled and are never touched by the import.
  const [values, setValues] = useState<CvFields>(() => Object.fromEntries(CV_FIELDS.map((k) => [k, p[k]])) as CvFields);
  const [review, setReview] = useState<Partial<Record<CvField, Review>>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const reviewed = Object.keys(review) as CvField[];
  const toDecide = reviewed.filter((k) => review[k]!.mine.trim()).length;

  function applyCv(fields: CvFields) {
    const next: Partial<Record<CvField, Review>> = {};
    for (const k of CV_FIELDS) {
      const cv = fields[k];
      // An empty CV value never wipes what you have; identical values need no review.
      if (!cv || cv === values[k].trim()) continue;
      next[k] = { mine: values[k], cv, choice: values[k].trim() ? "mine" : "cv" };
    }
    setReview(next);
    setValues((v) => ({ ...v, ...Object.fromEntries(Object.entries(next).filter(([, r]) => r.choice === "cv").map(([k, r]) => [k, r.cv])) }));
    setNotice(Object.keys(next).length ? null : "Your CV matched what is already in your profile, so there was nothing to change.");
  }

  function choose(k: CvField, choice: Choice) {
    const r = review[k];
    if (!r) return;
    setReview((rv) => ({ ...rv, [k]: { ...r, choice } }));
    setValues((v) => ({ ...v, [k]: choice === "cv" ? r.cv : r.mine }));
  }

  function discardImport() {
    setValues((v) => ({ ...v, ...Object.fromEntries(reviewed.map((k) => [k, review[k]!.mine])) }));
    setReview({});
  }

  const bind = (k: CvField): Bound => ({
    value: values[k],
    onChange: (v) => setValues((s) => ({ ...s, [k]: v })),
    review: review[k],
    onChoose: (c) => choose(k, c),
  });

  return (
    <div className="space-y-6">
      <CvImport onParsed={applyCv} />

      {notice && <p className="card text-sm">{notice}</p>}
      {reviewed.length > 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-brand-500/40 bg-brand-50 dark:bg-brand-700/10">
          <p className="text-sm">
            Imported from your CV: {reviewed.length} field{reviewed.length === 1 ? "" : "s"} highlighted below.
            {toDecide > 0 && ` ${toDecide} already had content, so choose "Keep mine" or "Use CV" for each.`} Nothing is saved until you press Save profile.
          </p>
          <button type="button" className="btn-secondary" onClick={discardImport}>Discard import</button>
        </div>
      )}

      <form action={action} onSubmit={() => setReview({})} className="space-y-6">
        <section className="card grid gap-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">About you</h2>
          <Input name="fullName" label="Full name" {...bind("fullName")} />
          <Input name="headline" label="Headline" {...bind("headline")} placeholder="Full-stack engineer and product builder" />
          <Input name="email" label="Email" {...bind("email")} type="email" />
          <Input name="phone" label="Phone" {...bind("phone")} />
          <Input name="location" label="Where you live" {...bind("location")} placeholder="Wembley, London" />
          <Input name="rightToWork" label="Right to work" value={p.rightToWork} placeholder="Full UK right to work" />
          <div className="sm:col-span-2">
            <Input name="links" label="Links" {...bind("links")} placeholder="Portfolio, GitHub, LinkedIn (comma separated)" />
          </div>
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold">Experience (used for AI drafts)</h2>
          <Area name="summary" label="Professional summary" {...bind("summary")} rows={4} />
          <Area name="skills" label="Skills" {...bind("skills")} rows={3} hint="Comma separated. These drive the match score, so use the words job adverts use: React, TypeScript, Figma, SQL..." />
          <Area name="experience" label="Work experience" {...bind("experience")} rows={14} hint="Paste your CV experience section. Include company, role, dates and bullet points with outcomes." />
          <Area name="education" label="Education and certifications" {...bind("education")} rows={4} />
          <Input name="writingTone" label="Writing tone" value={p.writingTone} placeholder="confident, warm, concise" />
        </section>

        <section className="card grid gap-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">What you are looking for (used for matching)</h2>
          <div className="sm:col-span-2">
            <Area name="targetRoles" label="Target roles" {...bind("targetRoles")} rows={2} hint="Comma separated, e.g. full stack developer, product engineer, frontend engineer" />
          </div>
          <Area name="preferredLocations" label="Preferred locations" value={p.preferredLocations} rows={2} hint="Comma separated, e.g. London, Watford" />
          <Area name="excludeKeywords" label="Exclude titles containing" value={p.excludeKeywords} rows={2} hint="e.g. principal, unpaid, commission only, 10+ years" />
          <Input name="minSalary" label="Minimum salary (£ per year)" value={p.minSalary ? String(p.minSalary) : ""} placeholder="45000" />
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" name="remoteOk" defaultChecked={p.remoteOk} className="h-4 w-4 accent-brand-600" />
            Open to remote roles
          </label>
        </section>

        <div className="sticky bottom-0 flex items-center gap-3 border-t border-zinc-200 bg-zinc-50/95 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
          <button className="btn-primary" disabled={pending}>{pending ? "Saving..." : "Save profile"}</button>
          {reviewed.length > 0 ? (
            <span className="muted text-sm">Imported changes are not saved yet.</span>
          ) : (
            msg && <span className="text-sm text-emerald-700 dark:text-emerald-400">{msg}</span>
          )}
        </div>
      </form>
    </div>
  );
}

type FieldProps = { name: string; label: string; value: string; onChange?: (v: string) => void; review?: Review; onChoose?: (c: Choice) => void };

// Controlled when onChange is given, otherwise uncontrolled with value as the default.
const valueProps = (value: string, onChange?: (v: string) => void) =>
  onChange
    ? { value, onChange: (e: { target: { value: string } }) => onChange(e.target.value) }
    : { defaultValue: value };

function Input({ name, label, value, onChange, review, onChoose, placeholder, type = "text" }: FieldProps & { placeholder?: string; type?: string }) {
  return (
    <Field review={review}>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} {...valueProps(value, onChange)} placeholder={placeholder} className="input" />
      <ReviewControls review={review} onChoose={onChoose} />
    </Field>
  );
}

function Area({ name, label, value, onChange, review, onChoose, rows, hint }: FieldProps & { rows: number; hint?: string }) {
  return (
    <Field review={review}>
      <label className="label" htmlFor={name}>{label}</label>
      <textarea id={name} name={name} rows={rows} {...valueProps(value, onChange)} className="input leading-relaxed" />
      {hint && <p className="hint">{hint}</p>}
      <ReviewControls review={review} onChoose={onChoose} />
    </Field>
  );
}

function Field({ review, children }: { review?: Review; children: React.ReactNode }) {
  if (!review) return <div>{children}</div>;
  return <div className="-mx-2 rounded-lg bg-brand-50 p-2 ring-1 ring-brand-500/40 dark:bg-brand-700/10">{children}</div>;
}

function ReviewControls({ review, onChoose }: { review?: Review; onChoose?: (c: Choice) => void }) {
  if (!review || !onChoose) return null;
  if (!review.mine.trim()) return <p className="mt-1.5 text-xs font-medium text-brand-700 dark:text-brand-100">Filled from your CV</p>;

  const other = review.choice === "mine" ? { label: "Show the CV version", text: review.cv } : { label: "Show your previous version", text: review.mine };
  return (
    <div className="mt-1.5 space-y-1.5">
      <div className="inline-flex overflow-hidden rounded-lg border border-zinc-300 text-xs dark:border-zinc-700">
        {(["mine", "cv"] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChoose(c)}
            aria-pressed={review.choice === c}
            className={`px-2.5 py-1 font-medium transition ${
              review.choice === c ? "bg-brand-600 text-white" : "bg-white text-zinc-700 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            {c === "mine" ? "Keep mine" : "Use CV"}
          </button>
        ))}
      </div>
      <details className="text-xs">
        <summary className="muted cursor-pointer">{other.label}</summary>
        <p className="mt-1 max-h-48 overflow-auto rounded-md border border-zinc-200 bg-white p-2 whitespace-pre-wrap dark:border-zinc-800 dark:bg-zinc-900">{other.text}</p>
      </details>
    </div>
  );
}
