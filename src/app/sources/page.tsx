import { desc } from "drizzle-orm";
import { addSearch, deleteCompany, deleteSearch, toggleCompany, toggleSearch } from "@/app/actions";
import { CompanyForm } from "@/components/CompanyForm";
import { FetchButton } from "@/components/FetchButton";
import { getDb, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const db = await getDb();
  const searches = await db.select().from(schema.searches).orderBy(desc(schema.searches.id));
  const companies = await db.select().from(schema.companies).orderBy(schema.companies.name);

  const keys = {
    reed: !!process.env.REED_API_KEY,
    adzuna: !!(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
    ai: !!process.env.ANTHROPIC_API_KEY,
    free: !!(process.env.FREELLM_BASE_URL && process.env.FREELLM_API_KEY),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Job sources</h1>
          <p className="muted text-sm">Where JobPilot looks. Jobs are fetched daily when deployed, or whenever you press the button.</p>
        </div>
        <FetchButton label="Fetch now" />
      </div>

      <section className="card">
        <h2 className="font-semibold">Connections</h2>
        <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
          <KeyStatus ok={keys.reed} label="Reed API" env="REED_API_KEY" />
          <KeyStatus ok={keys.adzuna} label="Adzuna API" env="ADZUNA_APP_ID / ADZUNA_APP_KEY" />
          <KeyStatus ok={keys.ai} label="AI drafting (Anthropic)" env="ANTHROPIC_API_KEY" />
          <KeyStatus ok={keys.free} label="Free models (FreeLLMAPI, optional)" env="FREELLM_BASE_URL / FREELLM_API_KEY" />
        </ul>
        <p className="hint">Company boards below need no key. Set keys in .env.local (local) or in Vercel project settings.</p>
      </section>

      <section className="card">
        <h2 className="font-semibold">Keyword searches</h2>
        <p className="muted mb-3 text-sm">Run against Reed and Adzuna. Add one per role type, e.g. &ldquo;full stack developer&rdquo; in London.</p>
        <form action={addSearch} className="grid gap-2 sm:grid-cols-[2fr_1.5fr_0.7fr_auto]">
          <input name="keywords" required placeholder="Keywords, e.g. product designer" className="input" />
          <input name="location" placeholder="Location, e.g. London" className="input" />
          <input name="distanceMiles" type="number" min={0} defaultValue={15} className="input" aria-label="Distance in miles" />
          <button className="btn-primary">Add</button>
        </form>
        <ul className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
          {searches.length === 0 && <li className="muted py-2 text-sm">No searches yet.</li>}
          {searches.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
              <span className={`flex-1 ${s.enabled ? "" : "muted line-through"}`}>
                <b>{s.keywords}</b>
                {s.location && <span className="muted"> in {s.location} ({s.distanceMiles} mi)</span>}
              </span>
              <form action={toggleSearch.bind(null, s.id, !s.enabled)}>
                <button className="btn-ghost px-2 py-1 text-xs">{s.enabled ? "Pause" : "Resume"}</button>
              </form>
              <form action={deleteSearch.bind(null, s.id)}>
                <button className="btn-ghost px-2 py-1 text-xs text-rose-600">Delete</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="font-semibold">Company career boards</h2>
        <p className="muted mb-3 text-sm">
          Track companies you would love to work for. Paste their careers link from Greenhouse, Lever or Ashby. Only roles matching your target roles or search keywords are added.
        </p>
        <CompanyForm />
        <ul className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
          {companies.length === 0 && <li className="muted py-2 text-sm">No companies yet.</li>}
          {companies.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2 text-sm">
              <span className={`flex-1 ${c.enabled ? "" : "muted line-through"}`}>
                <b>{c.name}</b> <span className="muted">{c.ats} / {c.slug}</span>
              </span>
              <form action={toggleCompany.bind(null, c.id, !c.enabled)}>
                <button className="btn-ghost px-2 py-1 text-xs">{c.enabled ? "Pause" : "Resume"}</button>
              </form>
              <form action={deleteCompany.bind(null, c.id)}>
                <button className="btn-ghost px-2 py-1 text-xs text-rose-600">Delete</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function KeyStatus({ ok, label, env }: { ok: boolean; label: string; env: string }) {
  return (
    <li className="flex items-start gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${ok ? "bg-emerald-500" : "bg-zinc-400"}`} />
      <span>
        <span className="font-medium">{label}</span>
        <span className="muted block text-xs">{ok ? "Connected" : `Set ${env}`}</span>
      </span>
    </li>
  );
}
