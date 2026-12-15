import { z } from 'zod';

// The Baton format, v1.0 draft. This file is the source of truth: the JSON Schema in
// ../schema/ is generated from it. See docs/SPEC.md for the normative text.
//
// Every object is a looseObject: unknown fields are kept, not stripped. Readers MUST ignore
// fields they don't know (SPEC §Versioning), and import/export must be lossless.

const Id = z.string().min(1);
const Timestamp = z.iso.datetime({ offset: true });

export const Provider = z.enum(['chatgpt', 'claude']);

export const Role = z.enum(['user', 'assistant', 'system', 'tool']);

export const CapturedVia = z.enum(['json', 'dom']);

// --- Messages -----------------------------------------------------------------------------

export const TextBlock = z.looseObject({
  type: z.literal('text'),
  markdown: z.string(),
});

export const CodeBlock = z.looseObject({
  type: z.literal('code'),
  language: z.string().optional(),
  filename: z.string().optional(),
  code: z.string(),
});

export const AttachmentRefBlock = z.looseObject({
  type: z.literal('attachment_ref'),
  attachmentId: Id,
});

export const ContentBlock = z.discriminatedUnion('type', [
  TextBlock,
  CodeBlock,
  AttachmentRefBlock,
]);

export const Message = z.looseObject({
  id: Id,
  // Messages form a tree: edits and regenerations are siblings under the same parent.
  parentId: Id.nullable(),
  role: Role,
  author: z
    .looseObject({
      provider: Provider,
      model: z.string().optional(),
    })
    .optional(),
  createdAt: Timestamp.optional(),
  content: z.array(ContentBlock),
  capturedVia: CapturedVia,
});

// --- Conversation -------------------------------------------------------------------------

export const Source = z.looseObject({
  provider: Provider,
  url: z.url().optional(),
  externalId: z.string().optional(),
  model: z.string().optional(),
});

export const Conversation = z.looseObject({
  id: Id,
  title: z.string(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
  source: Source,
});

// --- Checkpoints (baton-spec §4.4) --------------------------------------------------------

export const CheckpointItem = z.looseObject({
  text: z.string(),
  messageId: Id.optional(),
});

export const ArtifactRef = z.looseObject({
  // Stable key for "the same file" across versions, e.g. a filename or language + slot.
  key: z.string().min(1),
  filename: z.string().optional(),
  language: z.string().optional(),
  messageId: Id,
  // Copied exactly from the message. Never rewritten by a model.
  code: z.string(),
});

export const SectionName = z.enum(['goal', 'decisions', 'artifacts', 'openQuestions', 'nextStep']);

export const Checkpoint = z.looseObject({
  id: Id,
  createdAt: Timestamp,
  coversUpTo: Id,
  engine: z.enum(['nano', 'heuristic', 'manual']),
  goal: z.string(),
  decisions: z.array(CheckpointItem),
  artifacts: z.array(ArtifactRef),
  openQuestions: z.array(CheckpointItem),
  nextStep: z.string(),
  pinned: z.array(Id),
  userEdited: z.array(SectionName),
});

// --- Branches (baton-spec §4.6) -----------------------------------------------------------

export const BranchStatus = z.enum(['pending', 'open', 'merged', 'abandoned']);

export const Branch = z.looseObject({
  id: Id,
  parentConversationId: Id,
  forkedAt: Id,
  forkCheckpointId: Id,
  target: Provider,
  targetConversationId: Id.optional(),
  status: BranchStatus,
  mergedAt: Timestamp.optional(),
  deltaNote: z.string().optional(),
});

// --- Attachments and redactions -----------------------------------------------------------

export const Attachment = z.looseObject({
  id: Id,
  name: z.string(),
  mimeType: z.string().optional(),
  size: z.number().int().nonnegative().optional(),
  origin: z.enum(['uploaded', 'generated']),
  messageId: Id.optional(),
});

// Records THAT something was redacted. The secret's value is never stored here.
export const Redaction = z.looseObject({
  messageId: Id,
  kind: z.string().min(1),
  placeholder: z.string().min(1),
});

// --- File root ----------------------------------------------------------------------------

export const FORMAT_VERSION = '1.0';

export const BatonFile = z.looseObject({
  format: z.literal('baton'),
  // "<major>.<minor>". This draft reads any 1.x file.
  version: z.string().regex(/^1\.\d+$/, 'expected a 1.x version like "1.0"'),
  conversation: Conversation,
  messages: z.array(Message),
  head: Id.nullable(),
  branches: z.array(Branch),
  checkpoints: z.array(Checkpoint),
  attachments: z.array(Attachment),
  redactions: z.array(Redaction),
  // Vendor data, namespaced: keys must start with "x-", e.g. "x-chatgpt".
  extensions: z.record(z.string().regex(/^x-[a-z0-9-]+$/), z.unknown()),
});

export type Provider = z.infer<typeof Provider>;
export type Role = z.infer<typeof Role>;
export type ContentBlock = z.infer<typeof ContentBlock>;
export type Message = z.infer<typeof Message>;
export type Conversation = z.infer<typeof Conversation>;
export type Checkpoint = z.infer<typeof Checkpoint>;
export type Branch = z.infer<typeof Branch>;
export type Attachment = z.infer<typeof Attachment>;
export type Redaction = z.infer<typeof Redaction>;
export type BatonFile = z.infer<typeof BatonFile>;
