import { VercelError, createErrors } from '@vercel/error';
import {
  fromErrorResponseData,
  fromHttpResponse,
  type ResponseLike,
} from '@vercel/error/client';

const errors = createErrors({ scope: 'client' });

export async function readError(response: ResponseLike): Promise<VercelError> {
  const error =
    (await fromHttpResponse(response)) ??
    fromErrorResponseData({ error: { message: 'Unreadable response' } });
  return error instanceof VercelError ? error : errors.report('Unexpected');
}
