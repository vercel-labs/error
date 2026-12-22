import { VercelError } from '@vercel/error';
import { fromHttpResponse } from '@vercel/error/client';
import { formatError } from '@vercel/error/format';
import { VercelError as LiteVercelError } from '@vercel/error/lite';
import { errorResponse, wantsAnsi } from '@vercel/error/server';

const error = new VercelError('Failed');
const headers = {
  get: (name: string): string | null =>
    name.toLowerCase() === 'x-error-format' ? 'ansi' : null,
};

export const ansi: boolean = wantsAnsi({ headers });
export const response = errorResponse(error, { request: { headers } });
export const reconstructed = fromHttpResponse({
  status: 500,
  headers: { get: () => 'application/json' },
  json: async () => ({ error: { message: 'Failed' } }),
});
export const text: string = formatError(error, { format: 'plain' });
export const lite = new LiteVercelError('Failed', { code: 'failed' });
