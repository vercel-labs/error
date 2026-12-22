import { afterEach, describe, expect, it, vi } from 'vitest';

import { createErrors } from '.';
import { VercelError } from '../vercel-error';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('createErrors', () => {
  it('always returns create, raise, and report', () => {
    const errors = createErrors({ scope: 'auth' });
    expect(errors.create).toBeTypeOf('function');
    expect(errors.raise).toBeTypeOf('function');
    expect(errors.report).toBeTypeOf('function');
  });

  describe('optional scope', () => {
    it('works with no options at all', () => {
      const errors = createErrors();
      const error = errors.create('failed');
      expect(error).toBeInstanceOf(VercelError);
      expect(error.scope).toBeUndefined();
      expect(error.message).toBe('failed');
    });

    it('works when options are provided without a scope', () => {
      const report = vi.fn();
      const errors = createErrors({ onReport: report });
      const error = errors.report('boom', { code: 'oops' });
      expect(error.scope).toBeUndefined();
      expect(error.code).toBe('oops');
      expect(report).toHaveBeenCalledWith(error);
    });
  });

  describe('create', () => {
    it('creates a VercelError with scope applied', () => {
      const errors = createErrors({ scope: 'auth' });
      const error = errors.create('failed');
      expect(error).toBeInstanceOf(VercelError);
      expect(error.scope).toBe('auth');
      expect(error.message).toBe('failed');
    });

    it('merges default attributes', () => {
      const errors = createErrors({
        attributes: { 'service.name': 'postgres' },
        scope: 'db',
      });
      const error = errors.create('fail', {
        attributes: { 'db.query': 'SELECT' },
      });
      expect(error.attributes).toEqual({
        'db.query': 'SELECT',
        'service.name': 'postgres',
      });
    });

    it('merges default metadata', () => {
      const errors = createErrors({
        metadata: { pool: 'primary' },
        scope: 'db',
      });
      const error = errors.create('fail', {
        metadata: { query: 'SELECT' },
      });
      expect(error.metadata).toEqual({
        pool: 'primary',
        query: 'SELECT',
      });
    });

    it('does not call onReport', () => {
      const onReport = vi.fn();
      const errors = createErrors({ onReport });

      errors.create('fail');

      expect(onReport).not.toHaveBeenCalled();
    });
  });

  describe('raise', () => {
    it('throws a VercelError', () => {
      const errors = createErrors({ scope: 'auth' });
      expect(() => errors.raise('denied')).toThrow(VercelError);
    });

    it('does not call the reporter', () => {
      const onReport = vi.fn();
      const errors = createErrors({ onReport, scope: 'auth' });
      try {
        errors.raise('denied');
      } catch {
        // Expected
      }
      expect(onReport).not.toHaveBeenCalled();
    });
  });

  describe('report', () => {
    it('calls custom reporter, creates and returns the error', () => {
      const onReport = vi.fn();
      const errors = createErrors({ onReport, scope: 'analytics' });
      const error = errors.report('tracking failed');

      expect(error).toBeInstanceOf(VercelError);
      expect(onReport).toHaveBeenCalledOnce();
      expect(onReport).toHaveBeenCalledWith(error);
    });

    it.each([
      [
        'payments',
        'timeout',
        'VercelError [payments:timeout]: Request timed out',
      ],
      ['payments', undefined, 'VercelError [payments]: Request timed out'],
      [undefined, 'timeout', 'VercelError [timeout]: Request timed out'],
      [undefined, undefined, 'VercelError: Request timed out'],
    ])(
      'writes one terminal line for scope %s and code %s by default',
      (scope, code, expected) => {
        vi.stubGlobal('process', { stdout: {} });
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {
          // no-op
        });
        const errors = createErrors({ scope });

        const error = errors.report('Request timed out', {
          attributes: { region: 'iad1' },
          code,
          hint: 'Check service health',
          metadata: { attempt: 3 },
        });

        expect(error).toBeInstanceOf(VercelError);
        expect(spy).toHaveBeenCalledOnce();
        expect(spy).toHaveBeenCalledWith(expected);
      },
    );

    it('contains terminal controls and continuation lines by default', () => {
      vi.stubGlobal('process', { stdout: {} });
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {
        // no-op
      });
      const errors = createErrors({ scope: 'pay\x1b[2Jments' });

      errors.report('failed\x1b[31m red\x1b[0m\r\nforged\u2028line\n\tdetail', {
        code: 'time\x07out',
      });

      expect(spy).toHaveBeenCalledWith(
        'VercelError [payments:timeout]: failed red\n  forgedline\n  \tdetail',
      );
    });

    it('writes the original error object when no terminal is present', () => {
      vi.stubGlobal('process', undefined);
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {
        // no-op
      });
      const errors = createErrors({ scope: 'flags' });

      const error = errors.report('Flag request failed', {
        code: 'unavailable',
      });

      expect(spy).toHaveBeenCalledOnce();
      expect(spy.mock.calls[0]?.[0]).toBe(error);
    });

    it('sanitizes default output without calling a subclass toString override', () => {
      const ESC = '\x1b';
      vi.stubGlobal('process', {
        env: { NO_COLOR: '1' },
        stdout: { isTTY: false },
      });
      class HostileError extends VercelError {
        override toString(): string {
          throw new Error(`${this.name}.toString must not run`);
        }
      }
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {
        // no-op
      });
      const errors = createErrors({ ErrorClass: HostileError });

      errors.report(
        `failed${ESC}[31mred${ESC}[0m${ESC}]52;c;payload${ESC}\\end\nforged`,
      );

      expect(spy).toHaveBeenCalledOnce();
      const output = spy.mock.calls[0]?.[0];
      expect(output).toBeTypeOf('string');
      expect(output).not.toContain(ESC);
      expect(output).not.toContain('payload');
      expect(output).not.toMatch(/\nforged$/);
      spy.mockRestore();
    });

    it('creates the error before calling onReport', () => {
      let observed: VercelError | undefined;
      const errors = createErrors({
        onReport: (error) => {
          observed = error;
        },
      });

      const returned = errors.report('failed', { code: 'failure' });

      expect(observed).toBe(returned);
      expect(observed?.code).toBe('failure');
    });

    it('propagates a synchronous onReport failure', () => {
      const failure = new Error('diagnostics failed');
      const errors = createErrors({
        onReport: () => {
          throw failure;
        },
      });

      expect(() => errors.report('failed')).toThrow(failure);
    });
  });

  describe('destructuring', () => {
    it('supports destructuring all methods', () => {
      const { create, raise, report } = createErrors({ scope: 'test' });
      expect(create).toBeTypeOf('function');
      expect(raise).toBeTypeOf('function');
      expect(report).toBeTypeOf('function');
    });
  });

  describe('type-safe codes', () => {
    it('accepts typed error codes', () => {
      const errors = createErrors<'rate_limited' | 'expired'>({
        scope: 'auth',
      });
      const error = errors.create('denied', { code: 'rate_limited' });
      expect(error.code).toBe('rate_limited');
    });
  });

  describe('custom ErrorClass', () => {
    class DatabaseError extends VercelError {
      readonly retryable: boolean;
      constructor(
        message: string,
        options: ConstructorParameters<typeof VercelError>[1] = {},
      ) {
        super(message, options);
        this.name = 'DatabaseError';
        this.retryable = true;
      }
    }

    it('creates instances of the custom class', () => {
      const errors = createErrors({
        ErrorClass: DatabaseError,
        scope: 'db',
      });
      const error = errors.create('connection lost');
      expect(error).toBeInstanceOf(DatabaseError);
      expect(error).toBeInstanceOf(VercelError);
      expect(error.retryable).toBe(true);
      expect(error.name).toBe('DatabaseError');
      expect(error.scope).toBe('db');
    });

    it('raise throws the custom class', () => {
      const errors = createErrors({
        ErrorClass: DatabaseError,
        scope: 'db',
      });
      try {
        errors.raise('pool exhausted');
      } catch (error) {
        expect(error).toBeInstanceOf(DatabaseError);
        expect((error as DatabaseError).retryable).toBe(true);
      }
    });

    it('report returns the custom class', () => {
      const onReport = vi.fn();
      const errors = createErrors({
        ErrorClass: DatabaseError,
        onReport,
        scope: 'db',
      });
      const error = errors.report('query timeout');
      expect(error).toBeInstanceOf(DatabaseError);
      expect(onReport).toHaveBeenCalledWith(error);
    });

    it('merges attributes and metadata with custom class', () => {
      const errors = createErrors({
        ErrorClass: DatabaseError,
        attributes: { 'service.name': 'postgres' },
        metadata: { pool: 'primary' },
        scope: 'db',
      });
      const error = errors.create('fail', {
        attributes: { 'db.query': 'SELECT' },
        metadata: { shard: '3' },
      });
      expect(error).toBeInstanceOf(DatabaseError);
      expect(error.attributes).toEqual({
        'db.query': 'SELECT',
        'service.name': 'postgres',
      });
      expect(error.metadata).toEqual({
        pool: 'primary',
        shard: '3',
      });
    });

    it('defaults to VercelError when ErrorClass is not provided', () => {
      const errors = createErrors({ scope: 'default' });
      const error = errors.create('test');
      expect(error).toBeInstanceOf(VercelError);
      expect(error.constructor).toBe(VercelError);
    });
  });

  describe('docsBaseUrl', () => {
    it('derives link from a string base and the code', () => {
      const errors = createErrors({
        docsBaseUrl: 'https://vercel.com/docs/errors/db',
        scope: 'db',
      });
      const error = errors.create('fail', { code: 'pool_exhausted' });
      expect(error.link).toBe(
        'https://vercel.com/docs/errors/db/pool_exhausted',
      );
    });

    it('appends the code verbatim without changing its case', () => {
      const errors = createErrors({ docsBaseUrl: 'https://e.dev' });
      const error = errors.create('fail', { code: 'E1001' });
      expect(error.link).toBe('https://e.dev/E1001');
    });

    it('trims trailing slashes from a string base', () => {
      const errors = createErrors({ docsBaseUrl: 'https://e.dev/errors//' });
      const error = errors.create('fail', { code: 'timeout' });
      expect(error.link).toBe('https://e.dev/errors/timeout');
    });

    it('derives link from a function base', () => {
      const errors = createErrors({
        docsBaseUrl: (code) => `https://e.dev/${code}?ref=docs`,
      });
      const error = errors.create('fail', { code: 'timeout' });
      expect(error.link).toBe('https://e.dev/timeout?ref=docs');
    });

    it('skips derivation when there is no code', () => {
      const errors = createErrors({ docsBaseUrl: 'https://e.dev' });
      const error = errors.create('fail');
      expect(error.link).toBeUndefined();
    });

    it('lets an explicit per-error link win over docsBaseUrl', () => {
      const errors = createErrors({ docsBaseUrl: 'https://e.dev' });
      const error = errors.create('fail', {
        code: 'timeout',
        link: 'https://custom.example/timeout',
      });
      expect(error.link).toBe('https://custom.example/timeout');
    });

    it('skips derivation when the function base returns undefined', () => {
      const errors = createErrors({ docsBaseUrl: () => undefined });
      const error = errors.create('fail', { code: 'timeout' });
      expect(error.link).toBeUndefined();
    });

    it('does not set a link when docsBaseUrl is not provided', () => {
      const errors = createErrors({ scope: 'db' });
      const error = errors.create('fail', { code: 'timeout' });
      expect(error.link).toBeUndefined();
    });
  });
});
