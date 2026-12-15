# The Baton conversation format — v1.0

**Status: Draft (M0).** This document may change before `@baton/format` 1.0 is published. Feedback is welcome.

## 1. Purpose

A Baton file holds one AI chat conversation captured from a chat product (ChatGPT or Claude in v1), together
with its checkpoints, branches, attachment metadata and redaction records. It exists so that a conversation can be
handed to another assistant, merged back, exported and imported without losing structure.

The key words **MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT** and **MAY** are used as in
[RFC 2119](https://www.rfc-editor.org/rfc/rfc2119).

## 2. Files

- A Baton file is a UTF-8 JSON document. Its file name SHOULD end in `.baton.json`.
- The machine-readable schema is [`packages/format/schema/baton-1.0.schema.json`](../packages/format/schema/baton-1.0.schema.json)
  (JSON Schema draft 2020-12). It is generated from the Zod schemas in `packages/format/src/schema.ts`. If this text
  and the schema disagree, open an issue. Until that's resolved, the schema wins.

## 3. Top-level shape

| Field          | Type           | Notes                                                                    |
| -------------- | -------------- | ------------------------------------------------------------------------ |
| `format`       | `"baton"`      | MUST be exactly `"baton"`.                                               |
| `version`      | string         | `"<major>.<minor>"`, e.g. `"1.0"`. See §5.                               |
| `conversation` | Conversation   | Title, timestamps and `source` (`provider`, `url`, `externalId`, model). |
| `messages`     | Message[]      | A **tree**, not a list (§4.1).                                           |
| `head`         | string \| null | ID of the active leaf message on the source.                             |
| `branches`     | Branch[]       | Handoffs to another provider (§4.3).                                     |
| `checkpoints`  | Checkpoint[]   | Short records of the conversation's state (§4.2).                        |
| `attachments`  | Attachment[]   | Metadata only. File contents are not stored.                             |
| `redactions`   | Redaction[]    | What was redacted (§4.4).                                                |
| `extensions`   | object         | Vendor data (§4.5).                                                      |

Timestamps are ISO 8601 date-times with `Z` or an offset. IDs are non-empty strings. Records created by Baton use
UUIDv7. Messages keep the provider's own IDs where there are any.

## 4. Rules

### 4.1 Messages

- Each message has `id`, `parentId` (null for a root), `role` (`user`, `assistant`, `system` or `tool`), `content`
  and `capturedVia` (`json` or `dom`: how the message was captured).
- Edits and regenerations are **siblings**: messages with the same `parentId`. The active path is found by walking
  up from `head`.
- `content` is an ordered list of blocks:
  - `{ "type": "text", "markdown": "…" }`
  - `{ "type": "code", "language"?: "…", "filename"?: "…", "code": "…" }`
  - `{ "type": "attachment_ref", "attachmentId": "…" }`
- Code MUST be stored exactly as captured.

### 4.2 Checkpoints

A checkpoint has `goal`, `decisions`, `artifacts`, `openQuestions`, `nextStep`, `pinned` message IDs, and
`userEdited` (sections a user has edited, which automatic updates MUST NOT rewrite). `engine` records how it was
made: `nano`, `heuristic` or `manual`. `coversUpTo` is the last message it reflects.
An artifact's `code` MUST be copied exactly from its message, never rewritten.

### 4.3 Branches

A branch records a handoff: `parentConversationId`, `forkedAt` (message ID), `forkCheckpointId`, the `target`
provider, an optional `targetConversationId` and `status`: `pending`, `open`, `merged` or `abandoned`. A merged
branch MAY carry `mergedAt` and the `deltaNote` that was sent.

### 4.4 Redactions

A redaction records **that** a secret was masked: `messageId`, `kind` (e.g. `openai_key`) and `placeholder`
(e.g. `‹REDACTED:openai_key›`). A Baton file MUST NOT contain the redacted value anywhere.

### 4.5 Extensions

Provider- or tool-specific data MUST go under `extensions`, with keys of the form `x-<name>` (lowercase letters,
digits and hyphens), e.g. `"x-chatgpt"`. Readers MUST NOT require any extension to be present.

## 5. Versioning

- `version` follows SemVer's major.minor.
- A **minor** version only adds optional fields. Readers MUST ignore fields they don't know, and tools that rewrite a
  file SHOULD keep them.
- A **major** version may make breaking changes. Readers MUST reject a major version they don't support. The
  `migrate()` function in `@baton/format` will upgrade older majors step by step.

## 6. Example

```json
{
  "format": "baton",
  "version": "1.0",
  "conversation": {
    "id": "019b2f3a-6c1e-7d40-9a51-2f4b8c0d1e23",
    "title": "AI201 assignment help",
    "createdAt": "2026-12-15T09:00:00Z",
    "updatedAt": "2026-12-15T09:05:00Z",
    "source": {
      "provider": "chatgpt",
      "url": "https://chatgpt.com/c/abc123",
      "externalId": "abc123"
    }
  },
  "messages": [
    {
      "id": "m1",
      "parentId": null,
      "role": "user",
      "content": [{ "type": "text", "markdown": "Help me write a training loop." }],
      "capturedVia": "json"
    },
    {
      "id": "m2",
      "parentId": "m1",
      "role": "assistant",
      "author": { "provider": "chatgpt" },
      "content": [
        {
          "type": "code",
          "language": "python",
          "filename": "train.py",
          "code": "for x in data:\n    step(x)\n"
        }
      ],
      "capturedVia": "json"
    }
  ],
  "head": "m2",
  "branches": [],
  "checkpoints": [],
  "attachments": [],
  "redactions": [],
  "extensions": {}
}
```

## 7. Open points for 1.0

- `provider` is limited to `chatgpt` and `claude`. Decide whether 1.0 accepts any string so that other sites can be
  added in a minor version.
- How handoffs show edited or regenerated conversations (baton-spec §13.4).
