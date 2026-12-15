# ADR-0001: pnpm workspaces monorepo

**Status:** Accepted · **Date:** 2026-12-15

## Context

Baton has an open format that must be published to npm, pure logic (checkpoints, redaction, rendering), per-site
adapters and a Chrome extension. Later phases add a Mac helper, a desktop wrapper and an Android app that reuse parts
of this code or the schema.

## Decision

One repository, managed with pnpm workspaces:

- `packages/format`: the format (Zod schemas, generated JSON Schema). Published as `@baton/format`.
- `packages/core`: pure TypeScript logic.
- `packages/adapters`: site-specific capture and injection.
- `apps/extension` (WXT) and `apps/canary` (Playwright).

`format` and `core` must not use Chrome or DOM APIs. This is enforced in two places: their tsconfig has no DOM
lib and no chrome types (`tsconfig.pure.json`), and ESLint blocks browser globals and imports.

## Consequences

- The desktop wrapper and the helper can import `format` and `core` unchanged.
- One lockfile, one CI pipeline, and changes that span packages land in one commit.
- pnpm's strict `node_modules` catches undeclared dependencies.
- Contributors need pnpm. The `packageManager` field lets corepack provide it.
