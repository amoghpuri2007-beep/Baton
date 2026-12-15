import { z } from 'zod';
import { BatonFile } from './schema';

/** The JSON Schema (draft 2020-12) for a Baton file, generated from the Zod schema. */
export function buildJsonSchema() {
  return {
    title: 'Baton conversation file',
    ...z.toJSONSchema(BatonFile, { target: 'draft-2020-12' }),
  };
}
