// Keep words, combining marks and emoji intact while text is revealed.
export function splitStreamText(text: string): string[] {
  return text.match(/\S+\s*|\s+/gu) ?? [];
}

export function visibleStreamText(parts: string[], ticks: number): string {
  const partsPerTick = Math.max(1, Math.ceil(parts.length / 120));
  return parts.slice(0, Math.max(0, ticks) * partsPerTick).join('').trimEnd();
}

export function streamDurationTicks(parts: string[]): number {
  return Math.ceil(parts.length / Math.max(1, Math.ceil(parts.length / 120)));
}
