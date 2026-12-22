import { VercelError, createErrors } from '@vercel/error';
import { fromErrorResponseData, fromHttpResponse } from '@vercel/error/client';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const data = {
  error: {
    code: 'unavailable',
    message: 'Flags are unavailable.',
    scope: 'flags',
  },
};

const error = new VercelError('DEV_MESSAGE', { code: 'unavailable' });
assert(
  error.toString() === 'VercelError: DEV_MESSAGE',
  'VercelError#toString() is not the inherited Error#toString()',
);
assert(
  createErrors({ scope: 'flags' }).create('DEV_MESSAGE') instanceof VercelError,
  'createErrors did not construct the package VercelError',
);
assert(
  fromErrorResponseData(data) instanceof VercelError,
  'fromErrorResponseData did not construct the package VercelError',
);

(
  globalThis as typeof globalThis & {
    __vercelErrorBrowserCheck?: Promise<void>;
    __vercelErrorBrowserCheckComplete?: boolean;
  }
).__vercelErrorBrowserCheck = fromHttpResponse({
  headers: { get: () => 'application/json' },
  json: async () => data,
  status: 503,
}).then((responseError) => {
  assert(
    responseError instanceof VercelError && responseError.statusCode === 503,
    'fromHttpResponse did not construct the package VercelError',
  );
  (
    globalThis as typeof globalThis & {
      __vercelErrorBrowserCheckComplete?: boolean;
    }
  ).__vercelErrorBrowserCheckComplete = true;
});
