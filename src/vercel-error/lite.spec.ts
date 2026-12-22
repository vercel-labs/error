import { describe, expect, it } from 'vitest';

import { isVercelError, VercelError } from '../index';
import { VercelError as LiteVercelError } from '../lite';
import { buildErrorResponseData, errorResponse } from '../server';
import type { VercelErrorOptions } from '../types';

const options: VercelErrorOptions<'bad_input'> = {
  code: 'bad_input',
  public: { message: 'Could not update the flag' },
  scope: 'flags',
  statusCode: 409,
};

describe('lite VercelError', () => {
  it('uses the inherited Error toString()', () => {
    const lite = new LiteVercelError('Flag update failed', options);

    expect(lite.toString()).toBe('VercelError: Flag update failed');
  });

  it('is the class root VercelError extends', () => {
    const root = new VercelError('root');
    const lite = new LiteVercelError('lite');

    expect(Object.getPrototypeOf(VercelError)).toBe(LiteVercelError);
    expect(root).toBeInstanceOf(LiteVercelError);
    expect(root).toBeInstanceOf(VercelError);
    expect(lite).toBeInstanceOf(LiteVercelError);
    expect(lite).not.toBeInstanceOf(VercelError);
  });

  it('is recognized and produces the same responses as root', () => {
    const lite = new LiteVercelError('Flag update failed', options);
    const root = new VercelError('Flag update failed', options);
    const ansiRequest = {
      get: (name: string) =>
        name.toLowerCase() === 'x-error-format' ? 'ansi' : null,
    };

    expect(isVercelError(lite)).toBe(true);
    expect(buildErrorResponseData(lite)).toEqual(buildErrorResponseData(root));
    expect(errorResponse(lite)).toEqual(errorResponse(root));
    expect(errorResponse(lite, { request: ansiRequest })).toEqual(
      errorResponse(root, { request: ansiRequest }),
    );
  });
});
