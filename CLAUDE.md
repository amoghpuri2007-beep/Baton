# Baton

Chrome extension (MV3) and open conversation format for handing a chat between ChatGPT and Claude.
Specs: `docs/specs/baton-spec.md` (Phase 1) and `docs/specs/profile-switcher-spec.md` (v1.1).
If code and spec disagree, ask. Don't silently pick one.

## Layout (pnpm workspaces)

```
packages/
  format/     @baton/format: Zod schemas, types, validate, toMarkdown, generated JSON Schema. Published to npm.
  core/       checkpoint engines, redaction, handoff renderer, delta, size budgeting. Pure TS.
  adapters/   per-site capture / inject / limit-detect. Selectors and patterns live in a data-only config.
    fixtures/ sanitized JSON + HTML snapshots per site.
apps/
  extension/  WXT (MV3, Vite, TS) + React side panel.
  canary/     Playwright checks against the live sites. Local and manual only, never in CI.
docs/
  SPEC.md     normative format spec.
  adr/        one ADR per major decision (NNNN-title.md).
  specs/      product specs.
.github/workflows/  CI.
```

## Stack

TypeScript (strict) · pnpm · WXT · React + Tailwind · Dexie (IndexedDB) · Zod v4 · Vitest · Playwright · ESLint + Prettier.

Zod is the source of truth for the format. The JSON Schema in `packages/format/schema/` is generated from it
(`pnpm --filter @baton/format gen:schema`) and committed. Never edit it by hand.

## Hard rules

1. **`packages/format` and `packages/core` never touch Chrome or DOM APIs.** No `chrome.*`, `browser.*`, `window`,
   `document`, `localStorage`, `fetch` to sites, or DOM types. They must run unchanged in Node, the desktop wrapper and
   the helper. This is enforced: their tsconfig has no DOM lib and no chrome types, and ESLint blocks those globals.
   Don't loosen either check. Put anything that needs the browser in `adapters/` or `apps/extension` and pass plain
   data in.
2. **The extension never sends a message for the user and never calls the sites' internal APIs itself.** Capture is
   passive: only observe responses the page already loaded. Injection fills the composer, and the user presses send.
   No auto-submit, no clicking send, no requests to chatgpt.com/claude.ai endpoints made by us, no account automation
   or rotation.
3. **Data stays on the device.** No servers, analytics or telemetry. Redact secrets on every outgoing payload
   (handoff, merge note, export).
4. **No remote code (MV3).** Site selectors and patterns are data, bundled with the extension.
5. Add permissions only when a feature needs them. Host permissions are only chatgpt.com and claude.ai, never
   `<all_urls>`.

## How we write code

- Simple, readable code over clever abstractions. Plain functions and data first. Add an abstraction only when a
  second real use exists. Name things for what they are. Short files, early returns, no metaprogramming.
- **Every change comes with tests.** New behaviour gets a test. A bug fix gets a test that failed before the fix.
  Site changes get a new fixture plus a test.
- Validate every captured or imported record with `@baton/format` at the boundary.
- Keep types inferred from Zod (`z.infer`). Don't redeclare them by hand.

## Commands

```
pnpm install · pnpm lint · pnpm typecheck · pnpm test · pnpm format
pnpm --filter extension dev   # loads the extension in a dev browser
```

pnpm runs through corepack (`corepack pnpm …` if `pnpm` isn't on PATH).
Before calling work done, run lint, typecheck and test, and say plainly if anything fails.
