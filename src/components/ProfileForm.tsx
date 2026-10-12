"use client";

import { useActionState } from "react";
import { saveProfile } from "@/app/actions";
import type { Profile } from "@/lib/db/schema";

export function ProfileForm({ profile: p }: { profile: Profile }) {
  const [msg, action, pending] = useActionState(saveProfile, null);

  return (
    <form action={action} className="space-y-6">
      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">About you</h2>
        <Input name="fullName" label="Full name" value={p.fullName} />
        <Input name="headline" label="Headline" value={p.headline} placeholder="Full-stack engineer and product builder" />
        <Input name="email" label="Email" value={p.email} type="email" />
        <Input name="phone" label="Phone" value={p.phone} />
        <Input name="location" label="Where you live" value={p.location} placeholder="Wembley, London" />
        <Input name="rightToWork" label="Right to work" value={p.rightToWork} placeholder="Full UK right to work" />
        <div className="sm:col-span-2">
          <Input name="links" label="Links" value={p.links} placeholder="Portfolio, GitHub, LinkedIn (comma separated)" />
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Experience (used for AI drafts)</h2>
        <Area name="summary" label="Professional summary" value={p.summary} rows={4} />
        <Area name="skills" label="Skills" value={p.skills} rows={3} hint="Comma separated. These drive the match score, so use the words job adverts use: React, TypeScript, Figma, SQL..." />
        <Area name="experience" label="Work experience" value={p.experience} rows={14} hint="Paste your CV experience section. Include company, role, dates and bullet points with outcomes." />
        <Area name="education" label="Education and certifications" value={p.education} rows={4} />
        <Input name="writingTone" label="Writing tone" value={p.writingTone} placeholder="confident, warm, concise" />
      </section>

      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">What you are looking for (used for matching)</h2>
        <div className="sm:col-span-2">
          <Area name="targetRoles" label="Target roles" value={p.targetRoles} rows={2} hint="Comma separated, e.g. full stack developer, product engineer, frontend engineer" />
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
        {msg && <span className="text-sm text-emerald-700 dark:text-emerald-400">{msg}</span>}
      </div>
    </form>
  );
}

function Input({ name, label, value, placeholder, type = "text" }: { name: string; label: string; value: string; placeholder?: string; type?: string }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} defaultValue={value} placeholder={placeholder} className="input" />
    </div>
  );
}

function Area({ name, label, value, rows, hint }: { name: string; label: string; value: string; rows: number; hint?: string }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <textarea id={name} name={name} rows={rows} defaultValue={value} className="input leading-relaxed" />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}
