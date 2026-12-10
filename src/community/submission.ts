type Response = {data: unknown; error: {message?: string; code?: string} | null};

export function contributionError(reason: unknown): string {
  const error = reason as {message?: string; code?: string};
  const message = typeof error?.message === 'string' ? error.message : '';
  if (/confirm|verified email/i.test(message)) return 'Confirm your email before posting. Your draft is still here.';
  if (/session|jwt|not authenticated/i.test(message)) return 'Sign in again before posting. Your draft is still here.';
  if (error?.code === '42501' || /permission denied|row-level security/i.test(message))
    return 'Posting is not available for this account right now. Your draft is still here. Check your account or contact support.';
  if (!message || /fetch|network|timeout|aborted|connection/i.test(message))
    return 'The post could not be confirmed. Your draft is still here. Check your connection and try again.';
  return message.slice(0,500);
}

/** A network failure must never clear a draft or leave its publish button busy. */
export async function submitContribution(request: PromiseLike<Response>, needsId = true) {
  try {
    const result = await request;
    if (result.error) return {id: '', error: contributionError(result.error)};
    const data = result.data as {id?: unknown} | null;
    const id = typeof data?.id === 'string' ? data.id : '';
    if (needsId && !/^[0-9a-f-]{36}$/i.test(id))
      return {id: '', error: 'The server did not confirm the post. Your draft is still here. Please try again.'};
    return {id, error: ''};
  } catch (reason) {
    return {id: '', error: contributionError(reason)};
  }
}
