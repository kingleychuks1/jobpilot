"use client";

import { useRef, useState, useTransition } from "react";
import { parseCv } from "@/app/actions";
import { CV_EXTENSIONS, CV_UPLOAD_MAX_BYTES, type CvFields } from "@/lib/constants";

const formatSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

function validate(file: File): string | null {
  const name = file.name.toLowerCase();
  if (!CV_EXTENSIONS.some((ext) => name.endsWith(ext))) return "Upload a .pdf, .docx or .txt file.";
  if (file.size === 0) return "That file is empty.";
  if (file.size > CV_UPLOAD_MAX_BYTES) return `That file is ${formatSize(file.size)}. The limit is 4 MB, so try a smaller export of your CV.`;
  return null;
}

export function CvImport({ onParsed }: { onParsed: (fields: CvFields) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();

  function pick(f: File | undefined) {
    if (!f) return;
    const problem = validate(f);
    setError(problem);
    setFile(problem ? null : f);
  }

  function importCv() {
    if (!file) return;
    setError(null);
    const fd = new FormData();
    fd.append("cv", file);
    startTransition(async () => {
      try {
        const res = await parseCv(fd);
        if (!res.ok) return setError(res.error);
        onParsed(res.fields);
        setFile(null);
        if (inputRef.current) inputRef.current.value = "";
      } catch {
        // Rejected before our code ran, usually because the upload was too large.
        setError("The upload failed. The file may be too large, or the connection dropped. Try again with a smaller file.");
      }
    });
  }

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Import from CV</h2>
        <p className="muted text-sm">Fill the fields below from your CV. You review every change, and nothing is saved until you press Save profile.</p>
      </div>

      <label
        htmlFor="cvFile"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-4 py-6 text-center text-sm transition ${
          dragging
            ? "border-brand-500 bg-brand-50 dark:bg-brand-700/10"
            : "border-zinc-300 hover:border-brand-500 dark:border-zinc-700"
        }`}
      >
        {file ? (
          <span className="font-medium">
            {file.name} <span className="muted font-normal">({formatSize(file.size)})</span>
          </span>
        ) : (
          <span className="font-medium">Drop your CV here or click to choose a file</span>
        )}
        <span className="hint">PDF, Word (.docx) or plain text (.txt), up to 4 MB. The file is read once to fill the form and is never stored.</span>
        <input
          ref={inputRef}
          id="cvFile"
          type="file"
          accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          className="sr-only"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" disabled={!file || pending} onClick={importCv}>
          {pending ? "Reading your CV..." : "Import from CV"}
        </button>
        {pending && <span className="muted text-sm">This can take up to a minute.</span>}
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-400">
          {error}
        </p>
      )}
    </section>
  );
}
