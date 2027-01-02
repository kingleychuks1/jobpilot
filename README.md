# JobPilot

A personal platform for applying to jobs at volume without sending generic applications.

**How it works**

1. **Sources**: pulls fresh listings daily from the Reed and Adzuna job APIs (keyword searches) and from the public careers boards of companies you pick (Greenhouse, Lever, Ashby).
2. **Matching**: scores every job 0 to 100 against your profile (target roles, skills, location, salary floor) and auto-skips titles you exclude.
3. **Review queue**: triage in bulk (shortlist or skip dozens at once), sorted best match first.
4. **Tailoring**: one click writes a cover letter and rewritten CV bullets for that specific job, using only facts from your profile. Edit, then approve.
5. **Apply**: copy the letter, open the application page, submit it yourself, mark it applied. A follow-up date is set automatically.
6. **Tracker**: applied, interview, offer and rejected counts, response rate, and follow-ups that are due.

JobPilot deliberately does **not** auto-submit applications or scrape LinkedIn/Indeed. Those sites ban accounts for automation, and recruiters bin obviously mass-produced applications. You stay the one who presses submit; the platform does everything else.

---

## Folder structure

```
jobpilot/
  src/
    app/
      page.tsx              Dashboard
      jobs/page.tsx         Review queue (bulk triage)
      jobs/[id]/page.tsx    Job workspace (AI draft, edit, apply)
      tracker/page.tsx      Application tracker
      sources/page.tsx      Keyword searches + company boards
      profile/page.tsx      Your master profile
      login/page.tsx        Password screen (when APP_PASSWORD is set)
      api/cron/fetch/       Daily job fetch endpoint (Vercel Cron)
      actions.ts            All server actions (save, fetch, generate, status)
      layout.tsx, globals.css
    components/             UI pieces (tables, forms, badges, nav)
    lib/
      db/schema.ts          Database tables (Drizzle ORM)
      db/index.ts           Connection + auto table creation
      sources/reed.ts       Reed API client
      sources/adzuna.ts     Adzuna API client
      sources/ats.ts        Greenhouse, Lever, Ashby board clients
      matching.ts           Match scoring
      ingest.ts             Fetch, dedupe, score, store
      ai.ts                 Cover letter + CV bullet generation (Anthropic API)
      cv.ts                 CV upload parsing for Import from CV (Anthropic API)
      auth.ts               Simple password session
    proxy.ts                Protects every page behind the password
  vercel.json               Daily cron schedule
  .env.example              Every setting, documented
```

Stack: Next.js 16 (App Router, server actions), TypeScript, Tailwind CSS 4, Drizzle ORM on libSQL/SQLite.

---

## Keys you need (all free to start)

| What | Where | Env var |
|---|---|---|
| Reed job search | https://www.reed.co.uk/developers/jobseeker | `REED_API_KEY` |
| Adzuna job search | https://developer.adzuna.com | `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` |
| AI drafting | https://console.anthropic.com | `ANTHROPIC_API_KEY` (pay per use, pennies per application) |

You can start with just one job API. Company boards need no key at all.

---

## Option A: run it on your own computer (no hosting)

Needs Node.js 20 or newer.

```bash
cd jobpilot
npm install
cp .env.example .env.local     # then open .env.local and paste your keys
npm run dev
```

Open http://localhost:3000. Data is stored in a local `jobpilot.db` file. Leave `APP_PASSWORD` empty locally if you do not want a login screen.

In this mode jobs are fetched when you press **Fetch new jobs**. Nothing runs while your computer is off.

## Option B: host it on Vercel (recommended, free tier is enough)

Hosting gives you access from your phone and an automatic fetch every morning at 06:00 UTC.

Vercel cannot keep a local database file, so use a free hosted SQLite database from Turso. No code changes are needed.

1. **Database**: sign up at https://turso.tech, create a database, then copy its URL (`libsql://...`) and create an auth token.
2. **Code**: push this folder to a private GitHub repo.
3. **Vercel**: Add New Project, import the repo (it detects Next.js automatically).
4. **Environment variables** (Project Settings, Environment Variables):
   - `DATABASE_URL` = your Turso `libsql://...` URL
   - `DATABASE_AUTH_TOKEN` = your Turso token
   - `APP_PASSWORD` = a strong password (**required**, otherwise anyone with the link sees your data)
   - `CRON_SECRET` = any long random string
   - `ANTHROPIC_API_KEY`, `REED_API_KEY`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`
5. **Deploy**. Tables are created automatically on first load.

To change the fetch time, edit the schedule in `vercel.json` (cron syntax, UTC). The Hobby plan allows one cron run per day.

Other hosts (Railway, Render, a VPS) also work: run `npm run build && npm start` with the same environment variables.

---

## First run checklist

1. **Profile**: paste your CV experience, list skills the way adverts word them, set target roles, locations, salary floor and excluded words (e.g. `principal, unpaid, commission only`).
2. **Sources**: add 3 to 6 keyword searches (e.g. "full stack developer" in London) and the careers links of companies you admire.
3. Press **Fetch now**, then open **Queue**: shortlist in bulk, open each shortlisted job, **Generate draft**, edit, apply, **Mark as applied**.

A realistic pace once set up: 20 to 50 tailored applications a day.

## Import from CV

Instead of typing your profile by hand, upload your CV at the top of the **Profile** page and press **Import from CV**.

- Accepts `.pdf`, `.docx` and `.txt`, up to 4 MB (Vercel rejects request bodies over about 4.5 MB). Older `.doc` files are not supported, so save them as `.docx` or PDF first.
- PDFs are sent straight to the Anthropic API, which reads both text and scanned pages. Word files are converted to text with `mammoth` first.
- The AI fills name, contact details, location, links, headline, summary, skills, experience, education and target roles, using only what is in your CV. Anything missing is left blank.
- Your matching preferences (preferred locations, excluded titles, minimum salary, remote, right to work, writing tone) are never changed.
- Nothing is saved automatically. Changed fields are highlighted. Empty fields are filled from the CV; for fields that already had content you pick **Keep mine** or **Use CV**. Press **Save profile** when you are happy, or **Discard import** to undo.
- The file is only held in memory while it is read. It is never written to disk or the database.

Needs `ANTHROPIC_API_KEY`. Uses `ANTHROPIC_MODEL` if set, the same as AI drafts.

## Tips

- Saving the profile re-scores every open job, so tune skills and target roles until the top of the queue looks right.
- Find a company's board: open their careers page; if the URL contains `greenhouse.io`, `lever.co` or `ashbyhq.com`, paste it into Sources.
- The AI is instructed to never invent experience. Gaps it spots go into the job's Notes as "AI fit notes" so you can prepare for interview.

## Optional: free models with FreeLLMAPI

[FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi) runs on your own computer and combines the free tiers of several AI providers behind one endpoint. When it is set up, **Generate draft** uses free models first and falls back to Claude automatically if they fail or return something unusable. **Final pass with Claude** always uses Claude, for anything you actually send. CV import always uses Claude.

1. Install it:
   - **Mac desktop app (easiest, no Docker):** download the `.dmg` for your Mac from https://github.com/tashfeenahmed/freellmapi/releases/latest, drag FreeLLMAPI into Applications and open it. Its API runs at `http://127.0.0.1:31415/v1`.
   - **Docker:** `curl -fsSL https://freellmapi.co/install.sh | bash`. Its API runs at `http://localhost:3001/v1`.
2. Some free models work with no keys. For more and faster ones, add free provider keys on the **Keys** page (Google AI Studio, Groq, Cerebras, Mistral, OpenRouter).
3. Copy the unified key (`freellmapi-...`) from Keys > Unified API key.
4. In `.env.local` (use the address from step 1):
   ```
   FREELLM_BASE_URL=http://127.0.0.1:31415/v1
   FREELLM_API_KEY=freellmapi-...
   ```
5. Restart `npm run dev`. The Sources page shows "Free models" as connected.

Notes:
- Vercel cannot reach `localhost`, so the hosted JobPilot keeps using Claude unless FreeLLMAPI is hosted somewhere public.
- Free tiers may use prompts for training. Only your own CV and job adverts go through it.
- Use one account per provider; several accounts to get more free usage breaks their terms.
