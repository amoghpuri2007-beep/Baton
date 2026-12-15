import type { z } from 'zod';
import { BatonFile } from './schema';

export type ValidationResult =
  { ok: true; value: BatonFile } | { ok: false; issues: z.core.$ZodIssue[] };

/** Checks that `input` is a valid Baton file. Never throws. */
export function validate(input: unknown): ValidationResult {
  const result = BatonFile.safeParse(input);
  if (result.success) {
    return { ok: true, value: result.data };
  }
  return { ok: false, issues: result.error.issues };
}
