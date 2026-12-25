// Fast responses can start before the user has seen any reasoning.
export function thinkingCollapseDelay(firstReasoningAt: number | null, now: number): number {
  const visibleFor = firstReasoningAt === null ? 0 : Math.max(0, now - firstReasoningAt);
  return Math.max(500, 1800 - visibleFor);
}

export function thinkingSeconds(startedAt: number | undefined, endedAt: number | undefined, now: number): number | undefined {
  if (startedAt === undefined) return undefined;
  return Math.max(1, Math.round(Math.max(0, (endedAt ?? now) - startedAt) / 1000));
}
