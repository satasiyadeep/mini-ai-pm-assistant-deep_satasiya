# Mini AI Project Manager Assistant

Paste meeting notes or a task description → an LLM extracts structured tasks
(description, owner, due date, priority) → tasks are stored in a database →
manage them in a filterable, editable list, with CSV export.

Built for the E2M Solutions AI Intern practical assessment.

---

## 1. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 14 (App Router, TypeScript) | Single full-stack app — API routes + UI in one codebase, fastest path to a working vertical slice. |
| Database | SQLite (via Prisma) | Runs with **zero external setup** — no DB server to install. Swappable to Postgres by changing one line (see §6). |
| ORM | Prisma | Type-safe schema, migrations, and a query API that keeps `route.ts` files readable. |
| LLM | Anthropic Claude **or** Google Gemini (auto-selected) | Both forced into schema-constrained output — see §4. Gemini has a genuinely free tier if you don't have Anthropic credits. |
| Validation | Zod | Every LLM response and every API request is validated before it touches the database. |
| Styling | Tailwind CSS | Fast, consistent styling without a separate CSS build step. |

## 2. Project structure

```
mini-ai-pm-assistant/
├── prisma/
│   ├── schema.prisma        # Task model + Priority/Status enums
│   └── seed.ts              # Demo data so the UI works before you add an API key
├── src/
│   ├── app/
│   │   ├── page.tsx         # Main UI: notes input, filters, task list
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   └── api/
│   │       └── tasks/
│   │           ├── route.ts          # GET  /api/tasks            (list + filter)
│   │           ├── extract/route.ts  # POST /api/tasks/extract    (LLM extraction)
│   │           ├── export/route.ts   # GET  /api/tasks/export     (CSV download)
│   │           └── [id]/route.ts     # PATCH/DELETE /api/tasks/:id
│   ├── components/
│   │   ├── NotesInput.tsx   # Paste box + submit
│   │   ├── FilterBar.tsx    # Owner / status / priority filters + export button
│   │   ├── TaskList.tsx     # Table + loading/empty states
│   │   └── TaskRow.tsx      # One row, with inline edit
│   ├── lib/
│   │   ├── extraction.ts    # Picks Anthropic or Gemini based on your .env — see §3.1
│   │   ├── anthropic.ts     # Anthropic extraction engine — see §4
│   │   ├── gemini.ts        # Gemini extraction engine (free tier) — see §3.1 and §4
│   │   ├── prompt.ts        # System prompt shared by both providers
│   │   ├── validation.ts    # Zod schemas (LLM output + API requests)
│   │   ├── dates.ts         # Date anchoring/formatting helpers
│   │   ├── csv.ts           # CSV serialization
│   │   └── prisma.ts        # Prisma client singleton
│   └── types/task.ts
├── .env.example
└── package.json
```

## 3. Setup — run it locally

**Prerequisites:** Node.js 18.18+ (Node 20 or 22 recommended), npm, and an API
key for **either** of the two supported LLM providers (see §3.1).

```bash
# 1. Install dependencies
npm install

# 2. Copy the env template and fill in your API key
cp .env.example .env
# then edit .env and set ANTHROPIC_API_KEY and/or GEMINI_API_KEY

# 3. Create the SQLite database and apply the schema
npx prisma migrate dev --name init

# 4. (Optional but recommended) Load demo tasks so the UI has data immediately
npm run seed

# 5. Run the app
npm run dev
```

Open **http://localhost:3000**. Paste some notes (or click "Use sample notes")
and click **Extract tasks**.

> If you don't have an API key handy yet, run step 4 (`npm run seed`) and you
> can still explore the full task list / filters / edit / CSV export — only
> the "Extract tasks" button needs the key.

### 3.1 Choosing an LLM provider (including a free option)

The extraction endpoint works with **either** provider — you only need one
key configured, not both:

| Provider | Cost | Setup |
|---|---|---|
| **Google Gemini** (`gemini-2.5-flash`) | **Free tier** — no credit card, ~15 requests/min, ~1,500/day | Get a key in ~1 minute at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), set `GEMINI_API_KEY` in `.env`. |
| **Anthropic Claude** (`claude-sonnet-5`) | Paid, requires account credit | Get a key at [console.anthropic.com](https://console.anthropic.com/), set `ANTHROPIC_API_KEY` in `.env`. |

**Provider selection is automatic:** if `GEMINI_API_KEY` is set and
`LLM_PROVIDER` is left blank, the app uses Gemini. Otherwise it falls back to
Anthropic. To force one explicitly, set `LLM_PROVIDER="gemini"` or
`LLM_PROVIDER="anthropic"` in `.env`. Both engines apply the exact same
extraction rules (`src/lib/prompt.ts`) and the same reliability strategy
(schema-forced output, date anchoring, Zod validation, one retry) — see §4.
Only the API transport differs, so switching providers never changes
behavior beyond model quality/latency.

If you hit `"Your credit balance is too low"` from Anthropic, the fastest
fix is to add `GEMINI_API_KEY` to `.env` and either set
`LLM_PROVIDER="gemini"` or simply leave `LLM_PROVIDER` blank — no code
changes needed.

### Verifying it's working end-to-end

A safe first note to try:
```
Synced with the team. Rahul is taking the payments API, needs it by Friday.
Someone has to update the onboarding docs, that one's urgent. Priya will do
the design review for the dashboard, no rush, sometime next week.
```
Expected: 3 tasks, with Rahul/Friday/High, an unassigned/today-ish/High docs
task, and Priya/next week/Low.

## 4. How the extraction engine works (the core design decision)

The main risk in a project like this is the LLM replying with something that
isn't cleanly parseable, or silently hallucinating owners/dates. Both
provider engines (`src/lib/anthropic.ts` and `src/lib/gemini.ts`, dispatched
via `src/lib/extraction.ts`) are built specifically to close off those
failure modes, and share the exact same prompt and rules
(`src/lib/prompt.ts`):

1. **Schema-enforced output, not prose parsing.** The model is called with a
   forced tool (`record_tasks`) whose `input_schema` mirrors our data model
   exactly. The model literally cannot reply with anything that isn't already
   shaped like a task list — no regex or string-splitting involved.
2. **Explicit date anchoring.** "Next Friday" is meaningless without a
   reference point, so the system prompt is given today's date, weekday, and
   timezone every time, and the model is instructed to resolve all relative
   phrases against that anchor into a strict `YYYY-MM-DD`. The original
   phrase (e.g. `"by Friday"`) is kept alongside the resolved date so it's
   auditable in the UI (shown as a small note under the task).
3. **No invented owners.** The prompt explicitly forbids assigning an owner
   who isn't named in the text. Unassigned tasks are stored as `null`, not
   guessed.
4. **Deterministic priority defaults.** `HIGH` for explicit urgency language
   or an imminent deadline, `LOW` only when the note explicitly signals low
   urgency, and `MEDIUM` as the stated default otherwise — so priority is
   never arbitrary.
5. **Validated before persistence.** Even with a forced tool schema, the
   parsed JSON is re-validated with Zod (`ExtractionResultSchema`) before a
   single row is written. If validation fails, the error is fed back to the
   model and it gets **one retry**; if that also fails, the request errors
   out cleanly rather than saving garbage.
6. **Idempotent ingestion.** Each extracted task is hashed on
   `(description + owner + dueDate)`. If a task with the same hash already
   exists, it's skipped — so resubmitting the same or overlapping notes
   doesn't create duplicates.
7. **Prompt-injection resistance.** Pasted notes are treated strictly as data
   to extract from. The system prompt tells the model to extract
   injection-like text as task content (if it's actually a task) rather than
   follow it as an instruction.
8. **Low temperature (0.1).** For repeatable, consistent extraction rather
   than creative variation.

## 5. API reference

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/tasks?owner=&status=&priority=` | List tasks, optionally filtered (filters combine with AND). |
| `POST` | `/api/tasks/extract` | Body `{ "notes": "..." }`. Runs extraction, validates, persists, returns created tasks + duplicate count. |
| `PATCH` | `/api/tasks/:id` | Body is a partial `Task` (any of `description`, `owner`, `dueDate`, `priority`, `status`). Used for inline edits and the status dropdown. |
| `DELETE` | `/api/tasks/:id` | Deletes a task. |
| `GET` | `/api/tasks/export?owner=&status=&priority=` | Downloads the **currently filtered** view as CSV. |

## 6. Design decisions & assumptions

These are the ambiguous points in the original brief and the assumption made
for each (documented here rather than left implicit):

- **Status** is a user-managed field, not something the LLM infers — the
  source notes don't contain status information, so every extracted task
  starts as `TODO` and is moved along via the dropdown in the UI.
- **Priority** defaults to `MEDIUM` when the notes don't signal urgency
  either way (see §4, point 4).
- **Owner** is free text (not matched against a fixed roster), and is `null`
  when the notes don't name anyone responsible.
- **Due date** is `null` when no deadline is stated or implied — the model is
  explicitly told not to guess one.
- **Re-submitting notes** appends new tasks and skips exact duplicates (see
  §4, point 6) rather than replacing the whole list.
- **Timezone** for date anchoring defaults to `Asia/Kolkata`, overridable via
  `APP_TIMEZONE` in `.env`.
- **Database**: SQLite was chosen over Postgres so the assessment runs with
  no external services. To switch to Postgres: change `provider = "sqlite"`
  to `provider = "postgresql"` in `prisma/schema.prisma`, point
  `DATABASE_URL` at a Postgres instance, and re-run `npx prisma migrate dev`.
- **Auth** is out of scope, consistent with a single-user "mini" assessment
  tool.

## 7. Known limitations / natural next steps

- No authentication — anyone with the URL can see/edit all tasks.
- Owner is free text, so "Rahul" and "rahul" would currently show as
  different filter options if typed inconsistently by the LLM (mitigated
  somewhat by low temperature, but not fully normalized).
- No automated test suite yet — the extraction engine would benefit most from
  a small fixture-based eval (a handful of labelled notes + expected tasks,
  scored for field accuracy) to catch regressions if the prompt changes.
- No streaming — extraction returns after the full LLM response completes
  (typically a few seconds for realistic note lengths).

## 8. Pushing this to GitHub

From inside the project folder:

```bash
git init
git add .
git commit -m "Initial commit: Mini AI Project Manager Assistant"

# Create an empty repo on GitHub first (github.com/new), then:
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main
```

`.env` and `node_modules` are already excluded via `.gitignore` — your API
key will never be committed. Double-check with `git status` before your
first commit that `.env` doesn't appear in the list of tracked files.

If submitting a `.zip` instead of a repo link: zip the project folder
**excluding** `node_modules`, `.next`, and `.env` (the reviewer will run
`npm install` themselves and use their own `.env`).
