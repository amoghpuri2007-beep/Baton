# Baton — Spec

> **Working name:** Baton (as in a relay race: hand the conversation to the next runner).
> Before committing to it, check that the name is free on the Chrome Web Store, npm and GitHub. Other names to try: `threadhop`, `handover`, `relaychat`.

**Status:** Draft v0.1 · **Author:** Amogh · **Date:** 2026-12-15
**Phase 1 (this spec's main focus):** Chrome extension + open conversation format, for ChatGPT and Claude.
**v1.1:** Profile switcher, for handoffs between Chrome profiles on the same Mac. See `profile-switcher-spec.md`.
**Later phases (outlined only):** Android app + home-screen widget, desktop wrapper app, encrypted sync.

---

## 1. Problem

You're deep in a ChatGPT conversation and hit the usage cap, so you wait about 5 hours. You could keep going in Claude, but moving the context means copying by hand. The copy is lossy (code blocks, which version of a file is the latest, what was decided) and too long to paste. When you then want to bring what you did elsewhere *back* to the original thread, there's no way to do it.

**The fix:** a browser extension that

1. **captures** the conversations you have on ChatGPT and Claude into an open, documented format;
2. keeps a **rolling checkpoint** (a short "state of the project" note) up to date as you chat, so a handoff is ready *before* the limit hits;
3. **hands off** the conversation to another provider with one click;
4. **merges back** what happened on the other side as a short delta note.

## 2. Goals and non-goals

### Goals (v1)
- One-click handoff between **ChatGPT and Claude** (either direction).
- A checkpoint that is always current, generated **on-device** (Gemini Nano in Chrome), with a deterministic fallback.
- **Merge-back:** bring the results of a branch back to its parent thread as a delta note, with the full branch transcript kept locally and referenced by ID.
- **Open format:** versioned JSON Schema, `SPEC.md`, and a TypeScript library published to npm that the extension itself uses.
- **Secret redaction** before anything leaves the source site.
- **Export/import** conversations as `.baton.json` (lossless) and `.md` (readable).
- Detect "limit reached" and suggest a handoff.
- Published on the **Chrome Web Store**.

### Non-goals (v1)
- No backend, accounts or sync. Everything stays local in IndexedDB (sync arrives with Android in phase 2).
- No auto-send. The extension fills the target's input box and **you** press send.
- No model-to-model relay or debate mode, and no side-by-side "second opinion" comparison.
- No API-key based chatting. Baton works only with the official sites you already use.
- No feature that rotates between accounts of the same provider to dodge rate limits. That breaks provider terms, and the README says so plainly. Continuing on a *different provider* is the intended use. (The v1.1 profile switcher allows a manual move to another account of the same provider, but its limit picker never suggests one.)
- No Firefox build.
- No Gemini (gemini.google.com) support. The adapter interface makes it possible to add more sites later.

## 3. Users and core flows

**Primary user:** a student or developer who pays for (or uses the free tier of) one or more chat products and does long working sessions with them (coding, assignments, projects).

### Flow A — Handoff when the limit hits
1. You're chatting on chatgpt.com. Baton passively captures each turn, and the side panel shows a live checkpoint.
2. ChatGPT shows its limit banner. The adapter detects it, and the side panel shows **"Limit reached on ChatGPT — Continue in Claude"**.
3. You click **Claude**. A preview shows the payload (checkpoint + last 3 turns by default) and its size. If secrets were found, a redaction review appears first.
4. Baton opens claude.ai/new in a new tab and puts the handoff into the input box (as an attached `.md` file if it's long).
5. You press send. Baton sees the new conversation's URL and links it as a **branch** of the original thread.

### Flow B — Merge back
1. Later, ChatGPT's limit resets. On the original ChatGPT thread, the side panel shows **"1 open branch on Claude (14 turns) — Merge back"**.
2. You click it. Baton creates a **delta note** by comparing the checkpoint at the branch point with the branch's latest checkpoint: new decisions, final versions of changed code, resolved and new open questions. It ends with a reference: `Full branch: baton://branch/<id>` (kept locally, exportable).
3. The delta goes into ChatGPT's input box, and you press send. The branch is marked `merged`.

### Flow C — Manual handoff / export
Use **"Continue in…"** at any time from the side panel, or **Export** as `.baton.json` / `.md`. **Import** a `.baton.json` to resume it on any site (this produces a handoff from the imported data).

## 4. Architecture

### 4.1 Repository layout (pnpm workspaces monorepo)

```
baton/
├─ packages/
│  ├─ format/        # @baton/format — schema, types, validate, render-to-markdown (published to npm)
│  ├─ core/          # checkpoint engines, redaction, handoff renderer, delta, size budgeting (pure TS, no DOM/Chrome APIs)
│  └─ adapters/      # per-site capture / inject / limit-detect; shared later with the desktop wrapper
│     └─ fixtures/   # sanitized JSON + HTML snapshots per site, for tests
├─ apps/
│  ├─ extension/     # WXT (MV3, Vite, TS) + React side panel
│  └─ canary/        # Playwright scripts that check adapters against the live sites
├─ docs/
│  ├─ SPEC.md        # the open-format specification (human-readable, normative)
│  ├─ adr/           # Architecture Decision Records (one per major choice below)
│  └─ privacy.md     # privacy policy (needed for the Chrome Web Store)
└─ .github/workflows/  # lint, typecheck, unit, e2e-on-fixtures, release
```

Why this split: `format` and `core` don't depend on Chrome, so the desktop wrapper (phase 3) reuses them unchanged. The Android app (phase 2) reuses the **JSON Schema** through Kotlin codegen. A reviewer can see the separation between parts at a glance.

### 4.2 Extension components (MV3)

| Component | Runs in | Responsibility |
|---|---|---|
| **Interceptor** | Content script, `world: "MAIN"`, `document_start` | Wraps `fetch` (and SSE reads) to *passively* observe the conversation responses the page itself loads. Posts parsed payloads to the isolated content script. Never makes its own requests to the site. |
| **Site content script** | Isolated world | Runs the site adapter: merges JSON captures with DOM fallback, detects limits, performs injection on handoff. |
| **Service worker** | Background | Owns storage (IndexedDB via Dexie), routes messages, tracks pending handoffs by `tabId` → binds new conversation URLs to branches. |
| **Offscreen document** | Extension page | Hosts the Gemini Nano checkpoint engine (the Prompt API needs a page context; confirm whether the service worker can host it, and fall back to offscreen if not). |
| **Side panel** | React | Live checkpoint, branch tree, Continue-in buttons, previews, redaction review, export/import, settings. |

Permissions: `sidePanel`, `storage`, `unlimitedStorage`, `offscreen`, `tabs`, host permissions for `chatgpt.com` and `claude.ai` only. No `<all_urls>`.

**MV3 constraint:** remotely hosted code is forbidden, so adapter fixes ship as store updates, and store review can take days. Mitigation: keep selectors and patterns in a **data-only** config module. v1 bundles it. Fetching a signed JSON config (data, not code) remotely is a possible v1.x option, to be decided in an ADR.

### 4.3 Site adapters

Every adapter implements:

```ts
interface SiteAdapter {
  provider: 'chatgpt' | 'claude';
  matches(url: URL): boolean;
  conversationId(url: URL): string | null;
  // Capture
  fromNetwork?(req: ObservedRequest, body: unknown): CaptureResult | null; // JSON path
  fromDom(root: Document): CaptureResult;                                   // fallback path
  // Signals
  detectLimit(root: Document, lastNetworkError?: ObservedError): LimitSignal | null;
  isGenerating(root: Document): boolean;     // don't checkpoint mid-stream
  // Handoff target
  newChatUrl(): string;
  inject(payload: InjectPayload): Promise<InjectResult>; // text or file into the composer
}
```

**Capture strategy: JSON first, DOM fallback.**

- **ChatGPT:** when a conversation loads, the page fetches its full message tree as JSON, and new turns stream as SSE. Parse both passively. The DOM fallback reads `[data-message-author-role]` nodes.
- **Claude:** the page loads the conversation tree as JSON from its own API. Parse it passively. The DOM fallback reads message containers.
- Endpoint paths and selectors are **observations at the time of writing**. Each one lives in the data config with a fixture and a test, so a change in a site shows up as a failing test with a clear name.
- Every capture is tagged `capturedVia: "json" | "dom"`. The side panel shows a health badge: 🟢 JSON / 🟡 DOM fallback / 🔴 schema validation failed.

**Injection.** Both composers are rich-text editors (contenteditable), so setting `.value` won't work. Dispatch a synthetic `paste` event with a `DataTransfer`:
- If the payload is ≤ the inline budget (default **6,000 characters**, configurable per target): send it as `text/plain`.
- Otherwise attach a `File` named `baton-handoff-<title>.md` (the sites accept pasted files as attachments) plus a short inline instruction such as "Read the attached handoff, summarize where we left off in 3 lines, then continue."
- Verify the injection by reading the composer back or checking that an attachment chip appeared. If it fails, fall back to clipboard + toast ("Paste with Ctrl/Cmd+V").

**Limit detection.** Per-adapter text and pattern matchers for limit banners and errors, plus HTTP 429 / limit error codes seen by the interceptor. Debounced. The result is a `LimitSignal { provider, resetsAt?: Date, raw }`. Show the reset time if the site provides one.

### 4.4 Checkpoint engine

A **checkpoint** is a structured, short record of the conversation's current state:

```ts
interface Checkpoint {
  id: string; createdAt: string; coversUpTo: MessageId;
  engine: 'nano' | 'heuristic' | 'manual';
  goal: string;                    // what we're trying to do
  decisions: Item[];               // settled choices ("using Dexie for storage")
  artifacts: ArtifactRef[];        // latest version of each code block/file, by key
  openQuestions: Item[];
  nextStep: string;
  pinned: MessageId[];             // never dropped
  userEdited: SectionName[];       // sections the user edited; locked from auto-rewrite
}
```

**Incremental updates.** Gemini Nano's context window is small, so each update is `previousCheckpoint + new turns since coversUpTo → newCheckpoint`. Measure prompt size against `session.contextWindow` before sending and chunk the new turns if needed. Ask for output matching the checkpoint JSON schema through the Prompt API's structured-output option, and validate it with the format library. If validation fails, retry once, then keep the old checkpoint and mark it stale.

**When to update:** after an assistant turn finishes (`isGenerating` goes false), debounced 5 s. Also on demand, and always right before a handoff.

**Engines (one interface, `CheckpointEngine`):**
1. **`nano`** (default when `LanguageModel.availability()` reports available). Chrome's on-device model needs desktop Chrome with ≥22 GB free on the profile volume and either a GPU with >4 GB VRAM or 16 GB RAM with 4+ cores. The first use downloads the model, so show download progress in the panel.
2. **`heuristic`** (fallback, and always used for artifacts). The first user message becomes the goal. Code blocks are keyed by filename hint or else by language + similarity, and only the latest version of each is kept. Decision phrases ("let's go with", "we'll use", "final:") become decisions. User questions with no answer after them become open questions. The last user message becomes the next step.
3. **`manual`.** The user edits sections directly in the panel.

Artifacts are **always** tracked by the heuristic engine, even when Nano is on. Code must be copied exactly, never rewritten by a model.

**Steering (assumed, see §10):** pin any message, edit any section by hand (edited sections are locked until you unlock them), and view checkpoint history with a diff between versions and rollback.

### 4.5 Handoff renderer

Payload modes (picked in the preview, default **Checkpoint + last 3 turns**):
- `checkpoint`: checkpoint only
- `checkpoint+recent`: checkpoint plus the last N turns verbatim
- `full`: the full transcript (always sent as a file)

The output is a Markdown document from a template (users can override it in settings):

```
# Handoff from ChatGPT — "<title>"
You're continuing a conversation that started in another assistant. Read this, give a 3-line summary of where we left off, then continue from the last message.

## Goal
## Decisions so far
## Current files / code   (latest versions, fenced, with filenames)
## Open questions
## Next step
## Recent turns           (if mode includes them)
## Files to re-attach     (names only — see §4.8)
---
baton: conv=<id> branch=<id> format=1.0
```

The footer line lets the format be identified if the text is pasted somewhere else later. It is human-readable and contains nothing secret.

### 4.6 Branches and merge-back

- A handoff creates a `Branch { id, parentConversationId, forkedAt: MessageId, forkCheckpointId, target: provider, targetConversationId?, status: 'pending' | 'open' | 'merged' | 'abandoned' }`.
- **Binding:** the service worker stores `pendingHandoff[tabId]`. When that tab's URL changes to a conversation URL after send, it sets `targetConversationId` and status `open`. If nothing happens within 30 minutes, the branch goes back to `pending`, and you can bind it manually ("This chat is a branch of…").
- **Delta note:** compare `forkCheckpoint` with the branch's latest checkpoint. A structural diff (heuristic) covers decisions added or changed, artifacts that changed (sent in full), and questions resolved or added. Nano then turns that into short prose, with the heuristic text used if Nano isn't available. The note ends with `Full branch transcript: baton://branch/<id> (export from Baton)`.
- Merging stores `mergedAt` and the delta text, and the parent conversation gets a `merge` event in its timeline.
- Branches can be nested (a branch of a branch). The side panel shows a tree.

### 4.7 Secret redaction

- Runs on **every outgoing payload** (handoff, merge note, export). Stored data stays original and local; redaction happens only at the point of leaving.
- Detectors: a pattern catalog (OpenAI/Anthropic/Google/GitHub/AWS/Stripe-style key prefixes, JWTs, PEM private-key blocks, `postgres://user:pass@`-style URLs, `.env` lines `KEY=value` with a secret-like key name) plus a Shannon-entropy check for long random-looking strings inside code.
- If anything is found, a **review modal** lists each hit with context. All are masked by default (`‹REDACTED:openai_key›`), and each can be toggled.
- The format records *that* something was redacted (kind + placeholder + message ID), never the value.
- Test corpus: real-looking fake secrets plus known false positives (UUIDs, hashes in lockfiles, base64 images).

### 4.8 Attachments (assumed, see §10)

v1 records attachment **metadata only**: name, MIME type, size if known, `origin: 'uploaded' | 'generated'`, and which message it belongs to. No file contents are copied. The handoff lists them under "Files to re-attach", and the preview shows a checklist so you remember to attach them on the target.

### 4.9 Storage

- IndexedDB via Dexie. Tables: `conversations`, `messages`, `checkpoints`, `branches`, `attachments`, `events`, `settings`.
- **Sync-ready from day one** (sync itself is phase 2): every record has a UUIDv7 `id`, `updatedAt`, `deletedAt` (tombstone) and `deviceId`. Encryption-at-rest is not needed locally. For phase 2, each record is encrypted on the device before upload.
- Retention: keep everything by default, with a settings control for "delete conversations older than N days" and "delete all".

## 5. The open format — `baton` v1.0

### 5.1 Deliverables
- `docs/SPEC.md`: normative text (MUST/SHOULD), versioning rules, examples.
- `packages/format/schema/baton-1.0.schema.json`: JSON Schema (draft 2020-12).
- `@baton/format` on npm: types, `validate()`, `migrate()`, `toMarkdown()`, `fromMarkdown()` (best-effort), and a small CLI (`npx @baton/format validate file.baton.json`, `… render file.baton.json > out.md`).
- **Source of truth:** Zod schemas in TS, with the JSON Schema *generated* and committed. A CI check fails if the generated schema is out of date. Kotlin data classes for phase 2 are generated from the JSON Schema.

### 5.2 Shape (abridged)

```jsonc
{
  "format": "baton",
  "version": "1.0",
  "conversation": {
    "id": "019…", "title": "AI201 assignment help",
    "createdAt": "…", "updatedAt": "…",
    "source": { "provider": "chatgpt", "url": "…", "externalId": "…", "model": "…" }
  },
  "messages": [
    {
      "id": "…", "parentId": "…",            // tree, not a list: edits/regenerations are siblings
      "role": "user" | "assistant" | "system" | "tool",
      "author": { "provider": "chatgpt", "model": "…" },
      "createdAt": "…",
      "content": [
        { "type": "text", "markdown": "…" },
        { "type": "code", "language": "python", "filename": "train.py", "code": "…" },
        { "type": "attachment_ref", "attachmentId": "…" }
      ],
      "capturedVia": "json" | "dom"
    }
  ],
  "head": "<messageId>",                      // active leaf on the source
  "branches":    [ /* §4.6 */ ],
  "checkpoints": [ /* §4.4 */ ],
  "attachments": [ { "id": "…", "name": "data.csv", "mimeType": "text/csv", "origin": "generated" } ],
  "redactions":  [ { "messageId": "…", "kind": "openai_key", "placeholder": "‹REDACTED:openai_key›" } ],
  "extensions":  { }                          // namespaced vendor data, e.g. "x-chatgpt": {…}
}
```

### 5.3 Versioning rules
- SemVer on `version`. A minor version only adds optional fields, so readers MUST ignore unknown fields. A major version can change things in breaking ways, and `migrate()` handles each step.
- Provider-specific data goes only under `extensions["x-<provider>"]`.

## 6. Side panel UX

Top to bottom:
1. **Header:** site icon, conversation title, capture health badge (🟢/🟡/🔴), engine badge (Nano / Heuristic).
2. **Limit banner** (when detected): "Limit reached on ChatGPT · resets ~5:42 PM · Continue in [Claude]".
3. **Checkpoint card:** Goal · Decisions · Files · Open questions · Next step. Pin and edit controls, "updated 20 s ago", and a history icon.
4. **Continue in →** button for the other provider, a payload mode dropdown, and a live size estimate ("≈ 3,900 chars · inline" / "≈ 41k chars · as file").
5. **Branches:** a tree of this conversation's branches with status chips. "Merge back" appears on open branches when you're on the parent.
6. **Footer:** Export (.baton.json / .md), Import, Settings.

Empty states: not on a supported site ("Open ChatGPT or Claude"), Nano downloading (progress bar), adapter broken (🔴 "Capture failed on this page — report issue", which opens a prefilled GitHub issue with a **redacted**, size-capped DOM/JSON snapshot that the user reviews before sending).

Keyboard: `Alt+B` opens the panel, and `Alt+Shift+B` does a quick handoff to the last-used target.

## 7. Testing and reliability

| Layer | Tooling | What |
|---|---|---|
| Format | Vitest | Schema round-trips, migrations, `toMarkdown` golden files, generated schema up to date |
| Core | Vitest | Heuristic checkpointer, artifact keying, delta diff, redaction corpus (precision and recall targets), size budgeting |
| Adapters | Vitest + jsdom | Parse every fixture (JSON + HTML) per site; limit-banner fixtures; injection against a fake contenteditable |
| Extension e2e | Playwright (persistent context with the extension loaded) | Full flows against **local mock pages** built from fixtures. Deterministic, runs in CI |
| Live canary | Playwright, `apps/canary` | Loads one **existing** saved conversation per site with a test account, read-only (never sends a message), runs the adapter, validates against the schema. Run **locally, manually or at most weekly**. Automating the live sites even read-only is a terms-of-service grey area, so keep the volume tiny and don't run it from shared CI. On failure, it writes a report and opens a GitHub issue via `gh` |
| Runtime | In-extension | Every capture is validated against the schema; failures flip the health badge to 🔴 |

When a site changes: the canary or a user report flags it → save a new fixture (sanitized) → failing test → fix the selector/pattern in the data config → release. Write this loop down in `CONTRIBUTING.md`.

## 8. Privacy, terms and store compliance

- **Data never leaves the device** except when *you* paste a handoff into another provider. There is no server, no analytics, no telemetry. Say this in the first lines of the README and in the store listing.
- **Read-only, passive capture:** the extension only observes what the page already loaded for you. It never calls the providers' internal APIs itself, never sends messages on your behalf, and never automates accounts.
- **Store requirements:** a single-purpose description ("move AI chat context between assistants"), a justification for each host permission, the data-use disclosure ("website content: read locally, never transmitted"), a privacy policy URL (GitHub Pages hosting `docs/privacy.md`), and no remote code.
- Add a neutral note in the README about the providers' terms and the non-goal on account rotation (§2).

## 9. Milestones (Phase 1)

Assumed budget: **~6–8 weeks at ~10 hours a week** (see §10).

| Week | Milestone | Done when |
|---|---|---|
| 1 | **M0 Skeleton** | Monorepo, CI (lint, typecheck, test), WXT extension with an empty side panel, format v0 Zod schema + first draft of SPEC.md, ADR-001 (monorepo) and ADR-002 (JSON-first capture) |
| 2–3 | **M1 Capture** | ChatGPT + Claude adapters (JSON + DOM) with fixtures; Dexie storage; health badge; export/import `.baton.json` + `.md` |
| 3–4 | **M2 Handoff** | Renderer + templates, size budget, injection (text and file) on both targets, clipboard fallback, redaction + review modal, tab binding → branches |
| 5 | **M3 Checkpoints** | Heuristic engine; Nano engine in offscreen doc with structured output, incremental updates, download UX; pin/edit/history |
| 6 | **M4 Limits + merge** | Limit detection on both sites, delta note + merge-back flow, branch tree UI |
| 7–8 | **M5 Ship** | Playwright e2e on mocks, canary script, `@baton/format` 1.0 on npm, privacy policy, store listing + screenshots, 60-second demo GIF in README, architecture diagram, v1.0.0 release |

**Portfolio polish** (counts toward M5): README with a demo GIF above the fold, an architecture diagram, a "How it works" section, links to SPEC.md and the ADRs, CI badges, and a `CHANGELOG.md` with conventional commits.

## 10. Assumptions made (you didn't answer these; change them if they're wrong)

1. **Name:** "Baton", pending an availability check.
2. **Timeline:** ~6–8 weeks at ~10 h/week for Phase 1.
3. **Checkpoint steering:** pin messages, edit sections (edits are locked from auto-rewrite), and version history with rollback.
4. **Attachments:** metadata only, plus a "files to re-attach" checklist. No file contents copied in v1.
5. **Storage:** local-only in v1. Firebase sync arrives with the Android app.
6. **UI stack:** React + Tailwind in the side panel, WXT as the extension framework, Dexie for IndexedDB, Zod v4 for schemas.

## 11. Later phases (outline only; you'll decide when to start)

### Phase 2 — Android app + widget + encrypted sync
- **Kotlin app, share target.** Accept shared text or links from the ChatGPT and Claude apps. Parse shared conversation links or pasted transcripts (the `fromMarkdown` heuristics are ported, or the parsing runs through a shared spec). Build the handoff, then open the target app with an `ACTION_SEND` intent.
- **Home-screen widget (Jetpack Glance):** the latest checkpoint for the pinned conversation, with "Continue in…" buttons.
- **Sync:** Firebase Auth + Firestore with **end-to-end encryption**. A key is derived from your passphrase on each device (PBKDF2/Argon2 → AES-GCM via WebCrypto in the extension and Tink/JCA on Android). Firestore stores only ciphertext plus the plaintext fields needed for sync (`id`, `updatedAt`, `deletedAt`). The extension gains a sync module at this point.
- **On-device checkpoints on Android:** check whether ML Kit's on-device GenAI APIs (Gemini Nano on supported phones) fit. Otherwise use the heuristic engine only.
- Kotlin models are generated from the JSON Schema.

### Phase 3 — Desktop wrapper app
- The v1.1 Mac helper (`@baton/helper`, see `profile-switcher-spec.md`) becomes part of this app.
- **Electron or Tauri** app that loads chatgpt.com and claude.ai in tabs, injects the **same** `packages/adapters` + `packages/core`, and adds a tray icon + global hotkey. Decide which in an ADR. Electron's preload scripts and per-tab session partitions make injection easier; Tauri is much lighter.
- **Known risk:** Chrome's built-in Nano isn't available there, so checkpoints fall back to heuristics or an optional local model.

## 12. Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Sites change internal JSON or DOM | High | Adapter data config, fixtures, canary, runtime schema check + 🔴 badge, quick release loop |
| Store review delays urgent fixes | Medium | DOM fallback keeps working while the JSON path is fixed; consider signed remote *data* config later |
| Nano unavailable on many machines | Medium | Heuristic engine always works; artifacts never depend on Nano |
| Injection into rich-text editors breaks | Medium | Read-back verification, clipboard fallback |
| Terms-of-service concerns | Low–Medium | Passive read-only capture, no auto-send, no account automation, tiny local canary, clear README |
| Scope creep (Android/desktop/relay) | High | Phase 1 is just the extension; everything else is outlined in §11 and deliberately left out of v1 |

## 13. Open questions to settle during M0–M1

1. Can the Prompt API run in the MV3 service worker, or is an offscreen document required? (This affects §4.2.)
2. Is the inline budget the same for both targets, or does it need per-site values? Measure where each site starts converting a paste into an attachment.
3. Is the npm scope `@baton` available? If not, pick the final package name.
4. How should a conversation that's been edited or regenerated on the source be shown in the handoff? Proposal: only the active path (`head`), noting that other branches exist.
5. Should merge-back also work *across* siblings (branch A → branch B), or only child → parent? Proposal: only child → parent in v1.
