import { formatError } from '../format/index';
import { VercelError as LiteVercelError } from './lite';

/**
 * An `Error` with stable identity and separate developer and client text.
 * Construction validates `scope` and `code`, and freezes a copy of `public`.
 * Local instances satisfy `RecognizedVercelError` for response producers.
 * Use `instanceof` before calling methods on tagged data.
 *
 * @template TCode - Strongly typed error code union
 * @throws {TypeError} For blank identity or invalid `public` details.
 *
 * @example
 * ```ts
 * throw new VercelError('Database connection failed', {
 *   scope: 'database',
 *   code: 'unavailable',
 *   public: { message: 'Could not complete your request.' },
 * });
 * ```
 */
export class VercelError<
  TCode extends string = string,
> extends LiteVercelError<TCode> {
  /** Render developer fields; use `errorResponse()` for client-facing output. */
  override toString(): string {
    return formatError(this, { format: 'auto' });
  }
}
