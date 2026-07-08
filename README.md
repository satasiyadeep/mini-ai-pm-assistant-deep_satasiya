# Mini AI Project Manager Assistant

**AI Intern Practical Assessment — E2M Solutions**

A tool that turns unstructured meeting notes into structured, manageable
tasks. Paste free-form text → an LLM extracts each task's description,
owner, due date, and priority → tasks are persisted to a database → manage
them through a filterable, editable list, with CSV export.

---

## Table of contents

1. [Overview](#1-overview)
2. [Tech stack](#2-tech-stack)
3. [Project structure](#3-project-structure)
4. [Setup — run it locally](#4-setup--run-it-locally)
5. [How the extraction engine works](#5-how-the-extraction-engine-works)
6. [API reference](#6-api-reference)
7. [Design decisions & assumptions](#7-design-decisions--assumptions)
8. [Known limitations & natural next steps](#8-known-limitations--natural-next-steps)
9. [Pushing this to GitHub](#9-pushing-this-to-github)

---

## 1. Overview

The assessment's core challenge is reliable extraction — turning messy,
human-written notes into typed, trustworthy data — not just building CRUD
screens around it. This project treats that as the central design problem
and is built accordingly:

- **Extraction is schema-enforced, not prompt-and-hope.** The LLM is
  constrained to a fixed output shape it literally cannot deviate from, then
  the result is independently re-validated before anything is saved.
- **Two interchangeable LLM providers** (Anthropic Claude and Google
  Gemini) implement the exact same extraction rules from one shared prompt,
  so the app works regardless of which provider you have credit for —
  including a genuinely free option.
- **Every other requirement from the brief is implemented**: persistence,
  filtering by owner/status/priority, inline editing, and CSV export of the
  current filtered view.

## 2. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 14 (App Router, TypeScript) | Single full-stack app — API routes and UI in one codebase, fastest path to a working vertical slice. |
| Database | SQLite (via Prisma) | Runs with **zero external setup** — no database server to install. Swappable to Postgres by changing one line (§7). |
| ORM | Prisma | Type-safe schema, migrations, and a query API that keeps route handlers readable. |
| LLM | Anthropic Claude **or** Google Gemini (auto-selected) | Both forced into schema-constrained output — see §5. Gemini has a genuinely free tier if Anthropic credit isn't available. |
| Validation | Zod | Every LLM response and every API request is validated before it touches the database. |
| Styling | Tailwind CSS | Fast, consistent styling without a separate CSS build step. |

## 3. Project structure

```
mini-ai-pm-assistant/
├── prisma/
│   ├── schema.prisma          # Task model + Priority/Status enums
│   └── seed.ts                # Demo data so the UI works before an API key is added
├── src/
│   ├── app/
│   │   ├── page.tsx           # Main UI: notes input, filters, task list
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   └── api/tasks/
│   │       ├── route.ts               # GET   /api/tasks           (list + filter)
│   │       ├── extract/route.ts       # POST  /api/tasks/extract   (LLM extraction)
│   │       ├── export/route.ts        # GET   /api/tasks/export    (CSV download)
│   │       └── [id]/route.ts          # PATCH/DELETE /api/tasks/:id
│   ├── components/
│   │   ├── NotesInput.tsx     # Paste box + submit
│   │   ├── FilterBar.tsx      # Owner / status / priority filters + export button
│   │   ├── TaskList.tsx       # Table with loading/empty states
│   │   └── TaskRow.tsx        # One row, with inline edit
│   ├── lib/
│   │   ├── extraction.ts      # Selects Anthropic or Gemini based on .env — see §4.1
│   │   ├── anthropic.ts       # Anthropic extraction engine — see §5
│   │   ├── gemini.ts          # Gemini extraction engine (free tier), with retry/backoff — see §4.1, §5
│   │   ├── prompt.ts          # System prompt shared by both providers
│   │   ├── validation.ts      # Zod schemas (LLM output + API requests)
│   │   ├── dates.ts           # Date anchoring/formatting helpers
│   │   ├── csv.ts             # CSV serialization
│   │   └── prisma.ts          # Prisma client singleton
│   └── types/task.ts
├── .env.example
└── package.json
```

## 4. Setup — run it locally

**Prerequisites:** Node.js 18.18+ (Node 20 or 22 recommended), npm, and an
API key for **either** of the two supported LLM providers (see §4.1).

```bash
# 1. Install dependencies
npm install

# 2. Copy the env template and fill in your API key
cp .env.example .env
# then edit .env and set ANTHROPIC_API_KEY and/or GEMINI_API_KEY

# 3. Create the SQLite database and apply the schema
npx prisma migrate dev --name init

# 4. Load demo data so the UI has content immediately (optional but recommended)
npm run seed

# 5. Run the app
npm run dev
```

Open **http://localhost:3000**, paste some notes (or click **"Use sample
notes"**), and click **Extract tasks**.

> Don't have an API key yet? Run step 4 (`npm run seed`) and the full task
> list, filters, inline editing, and CSV export are all explorable
> immediately — only the **Extract tasks** button needs a key.

### 4.1 Choosing an LLM provider (including a free option)

Extraction works with **either** provider — only one key is required:

| Provider | Cost | Setup |
|---|---|---|
| **Google Gemini** (`gemini-2.5-flash`) | **Free tier** — no credit card, ~15 requests/min, ~1,500/day | Create a key in about a minute at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), then set `GEMINI_API_KEY` in `.env`. |
| **Anthropic Claude** (`claude-sonnet-5`) | Paid, requires account credit | Create a key at [console.anthropic.com](https://console.anthropic.com/), then set `ANTHROPIC_API_KEY` in `.env`. |

**Provider selection is automatic.** If `GEMINI_API_KEY` is set and
`LLM_PROVIDER` is left blank, the app uses Gemini; otherwise it falls back
to Anthropic. To force a specific provider, set `LLM_PROVIDER="gemini"` or
`LLM_PROVIDER="anthropic"` in `.env`. Both engines run the identical
extraction rules from `src/lib/prompt.ts` — only the API transport differs,
so switching providers changes model quality/latency, never behavior.

The Gemini engine also retries automatically (with exponential backoff) on
transient `503`/`429` errors from Google's API, so brief provider-side
overload doesn't surface as a failure — see §5, point 9.

### 4.2 Verifying it works end-to-end

Try this as a first note:

```
Synced with the team. Rahul is taking the payments API, needs it by Friday.
Someone has to update the onboarding docs, that one's urgent. Priya will do
the design review for the dashboard, no rush, sometime next week.
```

Expected result: three tasks — Rahul / Friday / High, an unassigned /
today-ish / High docs task, and Priya / next week / Low.

## 5. How the extraction engine works

The main risk in a project like this is the LLM replying with something
that isn't cleanly parseable, or silently hallucinating owners or dates.
Both provider engines (`src/lib/anthropic.ts` and `src/lib/gemini.ts`,
selected via `src/lib/extraction.ts`) are built specifically to close off
those failure modes, sharing one prompt and rule set
(`src/lib/prompt.ts`):

1. **Schema-enforced output, not prose parsing.** Anthropic is called with
   a forced tool (`record_tasks`) and Gemini with a `responseSchema` JSON
   mode — both mirror the data model exactly. The model cannot reply with
   anything that isn't already shaped like a task list; there's no regex
   or string-splitting involved anywhere in the pipeline.
2. **Explicit date anchoring.** "Next Friday" is meaningless without a
   reference point, so the system prompt is given today's date, weekday,
   and timezone on every call, and the model resolves all relative phrases
   against that anchor into a strict `YYYY-MM-DD`. The original phrase
   (e.g. *"by Friday"*) is kept alongside the resolved date so it stays
   auditable — shown as a small note under the task in the UI.
3. **No invented owners.** The prompt explicitly forbids assigning an owner
   who isn't named in the text. Unassigned tasks are stored as `null`, never
   guessed.
4. **Deterministic priority defaults.** `HIGH` for explicit urgency
   language or an imminent deadline, `LOW` only when the note explicitly
   signals low urgency, and `MEDIUM` as the stated default otherwise — so
   priority is never arbitrary.
5. **Validated before persistence.** Even with schema-forced output, the
   parsed JSON is independently re-validated with Zod
   (`ExtractionResultSchema`) before a single row is written. If validation
   fails, the error is fed back to the model for **one retry**; if that
   also fails, the request errors out cleanly rather than saving anything
   unvalidated.
6. **Idempotent ingestion.** Each extracted task is hashed on
   `(description + owner + dueDate)`. A task sharing an existing hash is
   skipped, so resubmitting the same or overlapping notes never creates
   duplicates.
7. **Prompt-injection resistance.** Pasted notes are treated strictly as
   data to extract from. The system prompt instructs the model to treat
   injection-like text as task content (if it genuinely describes a task)
   rather than follow it as an instruction.
8. **Low temperature (0.1).** For repeatable, consistent extraction rather
   than creative variation between runs.
9. **Transport-level resilience (Gemini).** Independent of the
   validation retry above, the Gemini engine retries the raw HTTP request
   itself up to three times with exponential backoff and jitter on `503`
   (model overloaded) or `429` (rate limited) responses, before surfacing
   an error to the user.

## 6. API reference

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/tasks?owner=&status=&priority=` | List tasks, optionally filtered (filters combine with AND). |
| `POST` | `/api/tasks/extract` | Body `{ "notes": "..." }`. Runs extraction, validates, persists, returns created tasks and duplicate count. |
| `PATCH` | `/api/tasks/:id` | Body is a partial task object (any of `description`, `owner`, `dueDate`, `priority`, `status`). Powers inline editing and the status dropdown. |
| `DELETE` | `/api/tasks/:id` | Deletes a task. |
| `GET` | `/api/tasks/export?owner=&status=&priority=` | Downloads the **currently filtered** view as CSV. |

## 7. Design decisions & assumptions

The original brief left some points open to interpretation. Rather than
resolve them silently, each decision is documented here:

- **Status** is a user-managed field, not something the LLM infers — the
  source notes carry no status information, so every extracted task starts
  as `TODO` and is advanced manually via the dropdown in the UI.
- **Priority** defaults to `MEDIUM` when the notes don't signal urgency
  either way (§5, point 4).
- **Owner** is free text, not matched against a fixed roster, and is
  `null` when the notes don't name anyone responsible.
- **Due date** is `null` when no deadline is stated or implied — the model
  is explicitly instructed not to guess one.
- **Re-submitting notes** appends new tasks and skips exact duplicates
  (§5, point 6) rather than replacing the existing list.
- **Timezone** for date anchoring defaults to `Asia/Kolkata`, overridable
  via `APP_TIMEZONE` in `.env`.
- **Database**: SQLite was chosen over Postgres so the project runs with no
  external services. To switch to Postgres, change `provider = "sqlite"`
  to `provider = "postgresql"` in `prisma/schema.prisma`, point
  `DATABASE_URL` at a Postgres instance, and re-run
  `npx prisma migrate dev`.
- **Authentication** is out of scope, consistent with a single-user "mini"
  assessment tool.

## 8. Known limitations & natural next steps

- No authentication — anyone with the URL can view or edit all tasks.
- Owner is free text, so inconsistent capitalization (e.g. "Rahul" vs.
  "rahul") could in principle produce separate filter entries — mitigated
  by low temperature, but not fully normalized.
- No automated test suite yet. The extraction engine would benefit most
  from a small fixture-based evaluation harness — a handful of labelled
  notes with expected output, scored for per-field accuracy — to catch
  regressions if the prompt changes.
- No response streaming — extraction returns after the full LLM response
  completes (typically a few seconds for realistic note lengths).

## 9. Pushing this to GitHub

From inside the project folder:

```bash
git init
git add .
git commit -m "Initial commit: Mini AI Project Manager Assistant"

# Create an empty repository on GitHub first (github.com/new), then:
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main
```

`.env` and `node_modules` are already excluded via `.gitignore`, so API
keys are never committed. Run `git status` before the first commit to
confirm `.env` doesn't appear among the tracked files.

If submitting a `.zip` instead of a repository link: exclude
`node_modules`, `.next`, and `.env` from the archive — the reviewer will
run `npm install` and use their own `.env`.