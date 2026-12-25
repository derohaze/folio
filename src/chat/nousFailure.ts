export function nousFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const status = /HTTP (\d{3})/.exec(message)?.[1];
  if (status === '401' || status === '403') return 'auth';
  if (status === '429') return 'busy';
  if (status === '408' || status === '504') return 'timeout';
  if (/returned no answer/i.test(message)) return 'no-answer';
  if (/stream (?:disconnected|ended|error)|Invalid Nous stream/i.test(message)) return 'interrupted';
  return 'connection';
}

export function nousFailureMessage(error: string) {
  switch (error) {
    case 'context-limit': return 'This message exceeds the context limit. Shorten it and try again.';
    case 'auth': return 'The model service could not authenticate. Check the provider configuration.';
    case 'busy': return 'The model service is busy. Try again shortly.';
    case 'timeout': return 'The model service timed out. Try again.';
    case 'no-answer': return 'The model returned no answer. Try again.';
    case 'interrupted': return 'The response stream was interrupted. Try again.';
    default: return 'Unable to complete the response.';
  }
}
