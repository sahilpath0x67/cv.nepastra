<div align="center">

<img src="public/icon.svg" alt="" width="72" height="72" />

# NepAstra CV

**A free resume and CV builder with honest AI editing.**<br />
Clean templates, review checks that explain themselves, and AI that isn't allowed to invent facts.

[**Open the app → cv.nepastra.com**](https://cv.nepastra.com)

![Next.js](https://img.shields.io/badge/Next.js_15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth_%2B_Firestore-FFCA28?logo=firebase&logoColor=black)
![Gemini](https://img.shields.io/badge/Google_Gemini-AI-8E75B2?logo=googlegemini&logoColor=white)

</div>

![The editor with a live A4 preview](docs/screenshots/editor.png)

## Why it's different

Most resume tools hand you a made-up "ATS score" and an AI that happily invents results. NepAstra CV does neither:

- **No fake scores.** Review findings and job matching say exactly what triggered them, and you can dismiss anything that doesn't apply.
- **AI that can't make things up.** Every AI answer is checked for numbers and stock phrases that weren't in your input (LinkedIn drafts are also checked for invented names), repaired once, and anything left is flagged before you accept it.
- **You stay in control.** Nothing the AI writes reaches your resume until you approve it, and every change can be undone.
- **Works without an account or AI.** Editing, review, job matching and export all run in the browser.

## Features

- **Editor**: profile, experience, education, projects, skills, and a **More** section for certifications, languages and interests. A progress card shows which essentials are still missing and links to the next step. Autosaves to the browser; signed-in users can sync copies to their account.
- **Twelve templates** grouped by use (traditional, modern, technical, early career, creative), chosen from a gallery opened beside the preview. Nine are one column; Split, Timeline and Sidebar place content side by side, which some job portals read out of order, and the gallery and Review say so. No template is claimed to guarantee a shortlist. Three typefaces, three sizes, any accent colour. Live A4 preview with page-break markers that match the printed output.
- **Languages**: the interface is in English, Nepali or Hindi. Each resume also has its own **resume language** (Design), which sets the printed headings, the page's `lang` attribute and the language AI drafts are written in. Changing the interface language never changes the resume. Resume typefaces fall back to Noto Serif/Sans Devanagari, and the Word export sets a Devanagari font for complex script.
- **Layout**: drag the divider between editor and preview (arrow keys work too), hide either pane, or switch to compact spacing from the Layout menu. All of it is remembered in the browser and can be reset.
- **Export**: PDF through the browser's print engine (real, selectable text that job portals can extract), Word (.docx), plain text, and a JSON backup that can be re-imported.
- **Review**: deterministic checks as you type, no AI and no made-up "ATS score". It covers:
  - missing contact details
  - weak, overlong or first-person bullets in experience and projects
  - stock phrases
  - dates: missing, unreadable, end before start, a whole range typed into one field, and mixed formats within a section
  - experience and education not listed most recent first
  - bullet openings repeated within an entry or across the resume, and the same bullet used twice
  - incomplete entries, including ones that won't print because they have dates or details but no title, school or name
  - page count and two-column templates

  Findings are grouped into *Must fix*, *Worth improving* and *Tips*. Every finding says what triggered it, how to fix it, and when it's reasonable to dismiss it. Dismissals are stored per resume in the browser, not in the resume data.
- **Job match**: paste a job ad to see its keyword coverage: which of the terms the ad repeats or names explicitly (tools, standards) also appear in the resume. Local, no AI. Each term shows why it was picked, its weight, and the resume wording it matched. Terms can be ignored, and the company name you enter is left out when the ad uses it only as a name. It is a gap-finding aid, not an ATS score or a hiring prediction. Details are in the header comment of `src/lib/resume/match.ts`.
- **AI tools** (Gemini): rewrite bullets or the summary, edit the whole resume, tailor it to a job ad, write a cover letter, and draft LinkedIn text.
- **LinkedIn drafts** (Letters & LinkedIn → LinkedIn): three headlines and three About sections, each with a different angle (role, skills, direction; story, concise, highlights). An optional note steers the drafts ("open to remote roles"). Each draft is editable and has a live character count against LinkedIn's limits (220 / 2,600), one-click copy, "Another version", and "Undo my edits". Drafts are saved per resume in the browser and never change the resume. There's no LinkedIn sign-in and no scraping: you copy the text and paste it into LinkedIn yourself.

## Screenshots

| Review | Job match |
| --- | --- |
| ![Review findings grouped by severity, each with a fix and a dismiss option](docs/screenshots/review.png) | ![Keyword coverage with an explanation for a missing term](docs/screenshots/job-match.png) |

![Design options in the dark theme](docs/screenshots/design-dark.png)

<p align="center">
  <img src="docs/screenshots/mobile-editor.png" alt="Editor on a phone" width="250" />
  &nbsp;
  <img src="docs/screenshots/mobile-preview.png" alt="Preview on a phone" width="250" />
  &nbsp;
  <img src="docs/screenshots/mobile-review.png" alt="Review on a phone" width="250" />
</p>

## How the AI is kept honest

All AI output passes through `src/lib/guard.ts` before the user sees it:

1. Prompts forbid inventing facts and list banned stock phrases ("spearheaded", "results-driven", "leveraged", em dashes, and about 40 more).
2. The server checks every answer for **numbers that aren't in the user's input** and for **banned phrases**. LinkedIn drafts are also checked for **names that aren't in the input** (employers, tools, places written like names), for LinkedIn's length limits, and for hashtags. If any are found, the model is sent the list of problems and asked once to fix them. Drafts are re-checked in the browser as the user edits them.
3. Safe mechanical fixes are applied (e.g. "utilized" → "used", em dash → comma). Nothing is deleted.
4. Anything still wrong is **flagged** in the UI. Changes with invented numbers start **unticked**.
5. Every AI change is shown before/after in a review dialog. Nothing is written until the user applies it, and every apply can be undone.

The same phrase list powers the Review panel. Text the user typed in the summary, experience and project bullets, and education details gets the same scrutiny.

## Accessibility

- Full keyboard use: a skip link, tab lists with arrow keys / Home / End, menus that close on Escape or Tab, and focus moved to the new heading when you step between sections.
- A visible focus outline on every control, including colour swatches, template cards and toggle buttons.
- Labelled tabs and panels, help text linked to its field, and screen-reader announcements for AI work, finished steps, errors and toasts.
- The interface's text colours meet WCAG AA contrast (4.5:1) on its page and card backgrounds, in both the light and dark themes.
- Phone layout with a bottom navigation bar, 16px inputs (no iOS zoom on focus) and touch-sized controls.

## Getting started

Requires Node.js 18.18 or newer.

```bash
git clone https://github.com/sahilpath0x67/cv.nepastra.git
cd cv.nepastra
npm install
cp .env.example .env.local   # then set GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

Everything except the AI tools works without an API key.

| Variable | Required | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | for AI features | https://aistudio.google.com/apikey. Everything else works without it. |
| `GEMINI_MODELS` | no | Comma-separated model list, tried in order on quota/availability errors. The built-in fallbacks are always added after it: `gemini-2.5-flash`, `gemini-flash-latest`, `gemini-2.5-flash-lite`, `gemini-flash-lite-latest`. The older single-model `GEMINI_MODEL` is still read if `GEMINI_MODELS` isn't set. |
| `AI_DAILY_LIMIT` | no | AI requests per IP per day (default 40). Also capped at 6 per minute. |
| `NEXT_PUBLIC_URL` | no | Canonical site URL for metadata, sitemap, robots. |
| `NEXT_PUBLIC_FIREBASE_*` | no | Overrides the built-in Firebase web config (`resume-ananta` project). |

### Firebase

- Saved resumes live in `users/{uid}.cvs`, the same place the previous version stored them, so existing saves still load (they are migrated on read).
- Deploy the included rules so users can only touch their own document: `firebase deploy --only firestore:rules`.
- For Google sign-in on the live domain, add it under Firebase Console → Authentication → Settings → Authorized domains.
- The Firebase web config in `src/lib/firebase.ts` is public by design; access is controlled by `firestore.rules`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |

## Deployment

The app builds as a self-contained Next.js server (`output: 'standalone'`) inside the multi-stage `Dockerfile` (Node 20 Alpine, listens on port 80).

`Pipelines/azure-pipeline.yml` runs on every push to `main` or `master` in Azure DevOps:

1. Builds the Docker image and pushes it to Docker Hub as `nepastra/nepastra-cv-web`, tagged with the build ID and `latest`.
2. Connects to the VPS over SSH, points `/opt/apps/docker-compose.yml` at the new image and restarts the `nepastra-cv-web` service.

Runtime secrets such as `GEMINI_API_KEY` live in the server's compose file, not in the image or the repository.

To build and run the image yourself:

```bash
docker build -t nepastra-cv-web .
docker run -p 3000:80 -e GEMINI_API_KEY=your-key nepastra-cv-web   # http://localhost:3000
```

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Styling | Plain CSS with design tokens (light + dark), separate print CSS for the resume |
| Accounts and sync | Firebase Auth + Firestore |
| AI | Google Gemini over REST, behind a server-side guard |
| Export | Browser print engine (PDF), `docx` (Word) |

## Project layout

```
src/
  app/
    page.tsx, layout.tsx      shell, fonts, metadata
    globals.css               interface design tokens and components (light + dark)
    resume.css                printable resume templates (print units, @page rules)
    auth/page.tsx             sign in / sign up / reset
    api/ai/*/route.ts         polish, tailor, cover-letter, linkedin
  components/
    Builder.tsx               workspace: state, AI calls, export, cloud sync
    editor/Editor.tsx         left column forms, progress card, section steps
    preview/                  ResumeDocument (pure renderer) and scaled Preview
    panels/                   Review, Job match, Letters & LinkedIn, Saved, AI proposal dialog
    ui/                       icons, tabs, menu, dialog, toasts, fields
  lib/
    guard.ts                  slop, invented-number and invented-name detection (shared client/server)
    ai/                       API contract, AI proposals, LinkedIn draft checks and storage
    resume/                   data model, migration, review checks, progress, date parsing, job matching
    server/                   Gemini REST client, rate limiting, prompts and the guard loop
    export/                   docx, plain text, backup
    cloud.ts, firebase.ts     account storage
docs/screenshots/             images used in this README
Dockerfile, .dockerignore     production image (standalone Next.js server)
Pipelines/azure-pipeline.yml  Azure DevOps: build, push to Docker Hub, deploy to the VPS
```

## Notes

- Rate limiting is in memory, per server instance. For multi-instance or serverless deployments with real traffic, move it to Redis/Upstash.
- Data from the previous version (browser storage, v1 backups, saved CVs) is migrated automatically.

---

<div align="center">
Built by <a href="https://github.com/sahilpath0x67">sahilpath0x67</a> for <a href="https://cv.nepastra.com">NepAstra</a>.
</div>
