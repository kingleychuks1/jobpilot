"use client";

import { useState, useTransition } from "react";
import { fetchNow } from "@/app/actions";
import type { FetchSummary } from "@/lib/ingest";

export function FetchButton({ label = "Fetch new jobs" }: { label?: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<FetchSummary | null>(null);

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        className="btn-primary"
        disabled={pending}
        onClick={() => start(async () => setResult(await fetchNow()))}
      >
        {pending ? "Fetching jobs..." : label}
      </button>
      {result && (
        <div className="text-sm">
          <p>
            Found <b>{result.found}</b>, added <b>{result.inserted}</b> new.
          </p>
          {result.errors.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-xs text-rose-600 dark:text-rose-400">
              {result.errors.slice(0, 5).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
