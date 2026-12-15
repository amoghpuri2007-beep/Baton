import { describe, expect, it } from 'vitest';
import committedSchema from '../schema/baton-1.0.schema.json';
import { buildJsonSchema } from './jsonSchema';

describe('generated JSON Schema', () => {
  it('matches the committed schema file (run `pnpm --filter @baton/format gen:schema` if this fails)', () => {
    expect(committedSchema).toEqual(buildJsonSchema());
  });

  it('is draft 2020-12 and allows unknown fields', () => {
    const schema = buildJsonSchema();
    expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(schema.additionalProperties).not.toBe(false);
  });
});
