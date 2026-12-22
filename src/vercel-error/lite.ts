import { normalizeErrorIdentity, pickPublicErrorDetails } from '../_internal';
import type {
  ErrorAttributes,
  ErrorMetadata,
  PublicErrorDetails,
  RecognizedVercelError,
  VercelErrorOptions,
} from '../types';
import { VERCEL_ERROR_TAG } from './tag';

/**
 * The marker provides recognition, not producer authentication or disclosure
 * approval.
 */
/* oxlint-disable-next-line typescript-eslint/no-unsafe-declaration-merging -- required for isolated declaration emission without adding a runtime field */
export interface VercelError<TCode extends string = string> {
  readonly [VERCEL_ERROR_TAG]: RecognizedVercelError<TCode>[typeof VERCEL_ERROR_TAG];
}

/**
 * The `VercelError` constructor contract without the terminal formatter.
 * Construction validates `scope` and `code`, and freezes a copy of `public`.
 * `toString()` is the inherited `Error#toString()`, for example
 * `VercelError: <message>`.
 *
 * `isVercelError()` and response producers accept instances of this class and
 * of root `VercelError`, which extends it. Instances of this class are not
 * `instanceof` root `VercelError`.
 *
 * @template TCode - Strongly typed error code union
 * @throws {TypeError} For blank identity or invalid `public` details.
 *
 * @example
 * ```ts
 * import { VercelError } from '@vercel/error/lite';
 *
 * throw new VercelError('Flag request failed', {
 *   scope: 'flags',
 *   code: 'unavailable',
 *   public: { message: 'Could not load feature flags.' },
 * });
 * ```
 */
export class VercelError<TCode extends string = string> extends Error {
  /** Developer message; responses use `public.message` or a generic message. */
  declare readonly message: string;

  /** Stable code included in responses when defined. */
  readonly code?: TCode;
  /** Error scope included in responses when defined. */
  readonly scope?: string;

  /** HTTP status mapping; `errorResponse()` accepts 400-599 and defaults to 500. */
  readonly statusCode?: number;

  /** Developer-facing explanation of why the failure occurred. */
  readonly reason?: string;
  /** Developer-facing advice rendered before `fix`. */
  readonly hint?: string;
  /** Developer-facing recovery guidance; it does not authorize action. */
  readonly fix?: string;
  /** Developer URL; set `public.link` separately for responses. */
  readonly link?: string;
  /** Client text, validated and frozen as a copy. */
  readonly public?: PublicErrorDetails;

  /** Mutable request ID included in `toJSON()` and excluded from responses. */
  requestId?: string;
  /** Mutable nested debugging data included in `toJSON()`, not responses. */
  metadata?: ErrorMetadata;
  /** Mutable flat telemetry values included in `toJSON()`, not responses. */
  attributes?: ErrorAttributes;

  constructor(message: string, options: VercelErrorOptions<TCode> = {}) {
    super(message, { cause: options.cause });

    this.name = 'VercelError';

    this.code = normalizeErrorIdentity(options.code, 'code') as
      | TCode
      | undefined;
    this.scope = normalizeErrorIdentity(options.scope, 'scope');
    this.statusCode = options.statusCode;
    this.reason = options.reason;
    this.hint = options.hint;
    this.fix = options.fix;
    this.link = options.link;
    this.public =
      options.public === undefined
        ? undefined
        : Object.freeze(pickPublicErrorDetails(options.public));
    this.requestId = options.requestId;
    this.metadata = options.metadata;
    this.attributes = options.attributes;

    Object.defineProperty(this, VERCEL_ERROR_TAG, { value: true });
  }

  /**
   * Object used by `JSON.stringify`. Includes `name`, `message`, `stack`, and
   * defined `VercelError` fields, but not `cause`. May contain developer and
   * server data; use `errorResponse()` for client output.
   */
  toJSON(): Record<string, unknown> {
    return {
      message: this.message,
      name: this.name,
      ...(this.stack ? { stack: this.stack } : {}),
      ...Object.fromEntries(
        Object.entries(this).filter(
          ([key, value]) =>
            key !== 'name' && key !== 'cause' && value !== undefined,
        ),
      ),
    };
  }
}
