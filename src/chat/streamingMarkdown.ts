// Render incomplete Markdown as it arrives without changing the saved response.
// Fenced code stays untouched so its punctuation remains visible.
export function streamingMarkdown(text: string): string {
  const lines = text.split('\n');
  let fence: {char: string; length: number} | undefined;
  for (const line of lines) {
    const match = /^ {0,3}(\x60{3,}|~{3,})/.exec(line);
    if (!match) continue;
    if (!fence) fence = {char:match[1][0], length:match[1].length};
    else if (match[1][0] === fence.char && match[1].length >= fence.length) fence = undefined;
  }
  if (fence) return text;
  const last = lines.length - 1;
  const header = (line: string) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/);
  const separator = (line: string) => /^\s*[|:\-\s]+$/.test(line) && line.includes('-') && line.includes('|');
  const tableDivider = (count: number) => '| ' + Array(count).fill('---').join(' | ') + ' |';
  if (last > 0 && separator(lines[last]) && lines[last - 1].includes('|') &&
      (last < 2 || !separator(lines[last - 2]))) {
    const count = header(lines[last - 1]).length;
    if (count > 1) lines[last] = tableDivider(count);
  } else if (/^\s*\|/.test(lines[last]) && (last === 0 || !lines[last - 1].trim())) {
    const count = header(lines[last]).length;
    if (count > 1) lines.push(tableDivider(count));
  }
  if (lines.length !== last + 1 || lines[last] !== text.split('\n')[last]) return lines.join('\n');

  let tail = lines[last];
  if (/^\s*(?:#{1,6}|[-+*]|\d+\.)\s*$/.test(tail) || /^\s*>\s*\[![A-Za-z]*$/.test(tail)) {
    lines[last] = '';
    return lines.join('\n');
  }
  // Hide the unfinished URL while keeping the link label readable.
  tail = tail.replace(/\[([^\]\n]+)\]\([^\)\n]*$/, '$1');
  const ticks = tail.match(/(?<!\\)\x60/g)?.length || 0;
  if (ticks % 2) {
    tail = tail.endsWith('\x60') ? tail.slice(0, -1) : tail + '\x60';
  } else {
    const triple = /(^|[\s(])\*\*\*([^\n*]+)(\*{0,2})$/.exec(tail);
    if (triple) {
      tail += '*'.repeat(3 - triple[3].length);
      lines[last] = tail;
      return lines.join('\n');
    }
    // Ignore punctuation inside completed inline code when checking emphasis.
    const plain = tail.replace(/\x60[^\x60]*\x60/g, '');
    for (const marker of ['**', '__']) {
      const escaped = marker === '**' ? /(?<![\\*])\*\*(?!\*)/g : /(?<![\p{L}\p{N}_\\])__(?!_)/gu;
      const count = plain.match(escaped)?.length || 0;
      if (count % 2) {
        const trailing = /\s*$/.exec(tail)?.[0] || '';
        const body = tail.slice(0, tail.length - trailing.length);
        if (body.endsWith(marker)) tail = body.slice(0, -marker.length) + trailing;
        else if (marker === '**' && body.endsWith('*')) tail = body + '*' + trailing;
        else tail = body + marker + trailing;
      }
    }
    const italic = /(^|[\s(])([*_])([^\s*_][^\n]*?)$/.exec(tail);
    if (italic && !italic[3].includes(italic[2]) && !italic[3].includes(italic[2] + italic[2])) {
      const trailing = /\s*$/.exec(tail)?.[0] || '';
      tail = tail.slice(0, tail.length - trailing.length) + italic[2] + trailing;
    }
  }
  lines[last] = tail;
  return lines.join('\n');
}
