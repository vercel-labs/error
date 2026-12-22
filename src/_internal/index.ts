import type { PublicErrorDetails } from '../types';

export function isObject(
  value: unknown,
): value is Record<PropertyKey, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeErrorIdentity(
  value: unknown,
  field: 'scope' | 'code',
): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${field} must be a nonblank string`);
  }
  return value;
}

export const OPTIONAL_PUBLIC_DETAIL_FIELDS = [
  'reason',
  'hint',
  'fix',
  'link',
] as const;

type MutablePublicErrorDetails = {
  -readonly [K in keyof PublicErrorDetails]?: PublicErrorDetails[K];
} & { message: string };

/* oxlint-disable no-control-regex -- intentional terminal control-char matching */
const ANSI_ESCAPE =
  /\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)?|[@-Z\\-_])/g;
const CONTROL_CHARS = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u2028\u2029]/g;
/* oxlint-enable no-control-regex */

/**
 * Remove terminal controls and Unicode line separators, normalize CRLF, and
 * remove bare carriage returns. Tabs and line feeds remain; callers contain
 * each continuation line under their own prefix.
 */
export function sanitize(text: string): string {
  return text
    .replace(ANSI_ESCAPE, '')
    .replace(CONTROL_CHARS, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '');
}

/**
 * Copy known public fields, reading each once. Requires a nonblank `message`,
 * drops blank details, and rejects other invalid values.
 */
export function pickPublicErrorDetails(value: unknown): PublicErrorDetails {
  if (!isObject(value)) {
    throw new TypeError('Public error message must be a nonblank string');
  }

  const message = value['message'];
  if (typeof message !== 'string' || message.trim().length === 0) {
    throw new TypeError('Public error message must be a nonblank string');
  }

  const details: MutablePublicErrorDetails = { message };
  for (const field of OPTIONAL_PUBLIC_DETAIL_FIELDS) {
    const fieldValue = value[field];
    if (fieldValue === undefined) {
      continue;
    }
    if (typeof fieldValue !== 'string') {
      throw new TypeError(`${field} must be a string`);
    }
    if (fieldValue.trim().length === 0) {
      continue;
    }
    details[field] = fieldValue;
  }
  return details;
}
