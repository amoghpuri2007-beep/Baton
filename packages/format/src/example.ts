import type { BatonFile } from './schema';

/** A small, complete, valid Baton file. Used in tests and in docs/SPEC.md. */
export const exampleFile: BatonFile = {
  format: 'baton',
  version: '1.0',
  conversation: {
    id: '019b2f3a-6c1e-7d40-9a51-2f4b8c0d1e23',
    title: 'AI201 assignment help',
    createdAt: '2026-12-15T09:00:00Z',
    updatedAt: '2026-12-15T09:05:00Z',
    source: { provider: 'chatgpt', url: 'https://chatgpt.com/c/abc123', externalId: 'abc123' },
  },
  messages: [
    {
      id: 'm1',
      parentId: null,
      role: 'user',
      createdAt: '2026-12-15T09:00:00Z',
      content: [{ type: 'text', markdown: 'Help me write a training loop.' }],
      capturedVia: 'json',
    },
    {
      id: 'm2',
      parentId: 'm1',
      role: 'assistant',
      author: { provider: 'chatgpt', model: 'gpt-x' },
      content: [
        { type: 'text', markdown: "Here's a start:" },
        {
          type: 'code',
          language: 'python',
          filename: 'train.py',
          code: 'for x in data:\n    step(x)\n',
        },
      ],
      capturedVia: 'json',
    },
  ],
  head: 'm2',
  branches: [],
  checkpoints: [
    {
      id: 'c1',
      createdAt: '2026-12-15T09:05:00Z',
      coversUpTo: 'm2',
      engine: 'heuristic',
      goal: 'Help me write a training loop.',
      decisions: [],
      artifacts: [
        {
          key: 'train.py',
          filename: 'train.py',
          language: 'python',
          messageId: 'm2',
          code: 'for x in data:\n    step(x)\n',
        },
      ],
      openQuestions: [],
      nextStep: 'Help me write a training loop.',
      pinned: [],
      userEdited: [],
    },
  ],
  attachments: [],
  redactions: [],
  extensions: {},
};
