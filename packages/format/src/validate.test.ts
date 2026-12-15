import { describe, expect, it } from 'vitest';
import { exampleFile } from './example';
import { validate } from './validate';

// An untyped deep copy, so tests can break it freely without touching the shared example.
function copyOfExample() {
  return JSON.parse(JSON.stringify(exampleFile));
}

function issuePaths(input: unknown): string[] {
  const result = validate(input);
  if (result.ok) return [];
  return result.issues.map((issue) => issue.path.join('.'));
}

describe('validate', () => {
  it('accepts a complete example file', () => {
    const result = validate(exampleFile);
    expect(result).toEqual({ ok: true, value: exampleFile });
  });

  it('rejects things that are not Baton files, without throwing', () => {
    expect(validate(null).ok).toBe(false);
    expect(validate('hello').ok).toBe(false);
    expect(validate({ ...copyOfExample(), format: 'other' }).ok).toBe(false);
  });

  it.each([
    'conversation',
    'messages',
    'head',
    'branches',
    'checkpoints',
    'attachments',
    'redactions',
    'extensions',
  ])('reports a missing top-level "%s" at its path', (field) => {
    const file = copyOfExample();
    delete file[field];
    expect(issuePaths(file)).toContain(field);
  });

  it('reports a missing nested field at its full path', () => {
    const file = copyOfExample();
    delete file.messages[1].capturedVia;
    expect(issuePaths(file)).toEqual(['messages.1.capturedVia']);
  });

  it('accepts any 1.x version and rejects other majors', () => {
    expect(validate({ ...copyOfExample(), version: '1.7' }).ok).toBe(true);
    expect(issuePaths({ ...copyOfExample(), version: '2.0' })).toEqual(['version']);
  });

  it('rejects an unknown role', () => {
    const file = copyOfExample();
    file.messages[0].role = 'narrator';
    expect(issuePaths(file)).toEqual(['messages.0.role']);
  });

  it('rejects an unknown content block type', () => {
    const file = copyOfExample();
    file.messages[0].content.push({ type: 'video', url: 'x' });
    expect(issuePaths(file)).toEqual(['messages.0.content.1.type']);
  });

  it('keeps unknown fields from newer minor versions instead of stripping them', () => {
    const file = copyOfExample();
    file.futureField = { a: 1 };
    file.messages[0].reactions = ['👍'];
    file.messages[1].content[1].lineCount = 2;

    const result = validate(file);

    expect(result.ok).toBe(true);
    expect(result.ok && result.value).toEqual(file);
  });

  it('only allows extension keys that start with "x-"', () => {
    expect(validate({ ...copyOfExample(), extensions: { 'x-chatgpt': { plan: 'plus' } } }).ok).toBe(
      true,
    );
    expect(validate({ ...copyOfExample(), extensions: { chatgpt: {} } }).ok).toBe(false);
  });
});
