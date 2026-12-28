"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { generateMaterials, saveJob, setStatus } from "@/app/actions";
import { JOB_STATUSES } from "@/lib/constants";
import type { Job } from "@/lib/db/schema";

export function JobWorkspace({ job, hasProfile, freeAi = false }: { job: Job; hasProfile: boolean; freeAi?: boolean }) {
  const [genPending, startGen] = useTransition();
  const [statusPending, startStatus] = useTransition();
  const [genMsg, setGenMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [saveMsg, saveAction, savePending] = useActionState(saveJob.bind(null, job.id), null);
  const [copied, setCopied] = useState<string | null>(null);

  // Remount the form fields after a fresh AI draft so defaultValues update.
  const formKey = `${job.updatedAt}-${job.coverLetter.length}-${job.cvBullets.length}`;

  const copy = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  };

  const readField = (name: string) =>
    (document.querySelector(`[name="${name}"]`) as HTMLTextAreaElement | null)?.value ?? "";

  return (
    <div className="space-y-4">
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Tailored application</h2>
            <p className="muted text-sm">AI drafts from your real profile. Always read and edit before sending.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className="btn-primary"
              disabled={genPending || !hasProfile}
              onClick={() => startGen(async () => setGenMsg(await generateMaterials(job.id)))}
            >
              {genPending ? "Writing draft..." : job.coverLetter ? "Regenerate draft" : "Generate draft"}
            </button>
            {freeAi && job.coverLetter && (
              <button
                className="btn"
                disabled={genPending || !hasProfile}
                onClick={() => startGen(async () => setGenMsg(await generateMaterials(job.id, "anthropic")))}
              >
                Final pass with Claude
              </button>
            )}
          </div>
        </div>
        {!hasProfile && (
          <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">
            Add your name and experience on the <Link href="/profile" className="underline">Profile</Link> page first.
          </p>
        )}
        {genMsg && (
          <p className={`mt-2 text-sm ${genMsg.ok ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
            {genMsg.message}
          </p>
        )}
      </section>

      <form key={formKey} action={saveAction} className="card space-y-4">
        <Field label="Cover letter" name="coverLetter" rows={14} defaultValue={job.coverLetter} onCopy={() => copy("Cover letter", readField("coverLetter"))} />
        <Field label="Tailored CV bullets" name="cvBullets" rows={8} defaultValue={job.cvBullets} onCopy={() => copy("CV bullets", readField("cvBullets"))} hint="Paste these into the experience section of your CV for this role." />
        <Field label="Notes" name="notes" rows={5} defaultValue={job.notes} />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={job.status} className="input capitalize">
              {JOB_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="followUpAt">Follow up on</label>
            <input id="followUpAt" type="date" name="followUpAt" defaultValue={job.followUpAt ?? ""} className="input" />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button className="btn-secondary" disabled={savePending}>{savePending ? "Saving..." : "Save changes"}</button>
          {saveMsg && <span className="text-sm text-emerald-700 dark:text-emerald-400">{saveMsg}</span>}
          {copied && <span className="text-sm text-emerald-700 dark:text-emerald-400">{copied} copied</span>}
        </div>
      </form>

      <section className="card">
        <h2 className="font-semibold">Apply</h2>
        <ol className="muted mt-1 list-decimal space-y-0.5 pl-5 text-sm">
          <li>Save your edits, then copy the cover letter.</li>
          <li>Open the application page and submit it yourself.</li>
          <li>Come back and mark it applied. A follow-up is set for 7 days later.</li>
        </ol>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => copy("Cover letter", readField("coverLetter"))}>
            Copy cover letter
          </button>
          <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn-secondary">
            Open application page &#8599;
          </a>
          <button
            type="button"
            className="btn-primary"
            disabled={statusPending || job.status === "applied"}
            onClick={() => startStatus(() => setStatus(job.id, "applied"))}
          >
            {job.status === "applied" ? "Applied" : statusPending ? "Saving..." : "Mark as applied"}
          </button>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  name,
  rows,
  defaultValue,
  hint,
  onCopy,
}: {
  label: string;
  name: string;
  rows: number;
  defaultValue: string;
  hint?: string;
  onCopy?: () => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <label className="label" htmlFor={name}>{label}</label>
        {onCopy && (
          <button type="button" onClick={onCopy} className="text-xs text-brand-600 hover:underline">
            Copy
          </button>
        )}
      </div>
      <textarea id={name} name={name} rows={rows} defaultValue={defaultValue} className="input font-[inherit] leading-relaxed" />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}
