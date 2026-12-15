# ADR-0002: JSON-first capture with DOM fallback

**Status:** Accepted · **Date:** 2026-12-15

## Context

To build a handoff, Baton needs the conversation as structured data: the message tree, roles, and exact code
blocks. Both ChatGPT and Claude load the conversation as JSON from their own APIs, and ChatGPT streams new turns as
SSE. The rendered DOM has the same content, but it is lossy (rendered Markdown, collapsed code) and changes often.

Baton must not call the sites' internal APIs or send messages itself (CLAUDE.md hard rule 2).

## Decision

- A content script in the page's `MAIN` world, at `document_start`, wraps `fetch` (and SSE reads) to **passively
  observe** the responses the page itself requests. It never makes its own requests.
- The adapter parses those responses into the Baton format (`capturedVia: "json"`).
- If the JSON path fails or isn't available, the adapter reads the DOM instead (`capturedVia: "dom"`).
- Endpoint paths and selectors live in a data-only config. Each one has a fixture and a test.
- Every capture is validated with `@baton/format`. The side panel shows a health badge: JSON, DOM fallback or
  failed.

## Consequences

- Captures are close to lossless: the full tree, and exact code.
- Internal JSON shapes can change without notice. Fixtures, the canary and the runtime health badge make breakage
  visible quickly, and the DOM fallback keeps basic capture working while a fix ships through store review.
- Wrapping `fetch` in the main world must be careful: no changes to requests or responses, and response bodies are
  read only from clones.
