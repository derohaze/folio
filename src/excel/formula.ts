import { isFormula, letterToCol, type ExcelCell, type ExcelSheet } from './excelTypes';

export type CellValue = string | number | undefined;
type RangeValue = { range: CellValue[] };
type Arg = CellValue | RangeValue;

type Token =
  | { t: 'num'; v: number } | { t: 'str'; v: string } | { t: 'id'; v: string } | { t: 'op'; v: string }
  | { t: 'lp' } | { t: 'rp' } | { t: 'comma' } | { t: 'colon' };

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < source.length && /[0-9.]/.test(source[j])) j++;
      const value = Number(source.slice(i, j));
      tokens.push({ t: 'num', v: Number.isFinite(value) ? value : 0 });
      i = j; continue;
    }
    if (ch === '"') {
      let j = i + 1, text = '';
      while (j < source.length && source[j] !== '"') { text += source[j]; j++; }
      tokens.push({ t: 'str', v: text }); i = j + 1; continue;
    }
    if (/[A-Za-z_\u0600-\u06ff]/.test(ch)) {
      let j = i;
      while (j < source.length && /[A-Za-z0-9_.\u0600-\u06ff]/.test(source[j])) j++;
      tokens.push({ t: 'id', v: source.slice(i, j) }); i = j; continue;
    }
    if (ch === '(') { tokens.push({ t: 'lp' }); i++; continue; }
    if (ch === ')') { tokens.push({ t: 'rp' }); i++; continue; }
    if (ch === ',') { tokens.push({ t: 'comma' }); i++; continue; }
    if (ch === ':') { tokens.push({ t: 'colon' }); i++; continue; }
    const two = source.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') { tokens.push({ t: 'op', v: two }); i += 2; continue; }
    tokens.push({ t: 'op', v: ch }); i++;
  }
  return tokens;
}

const isRange = (value: Arg): value is RangeValue => typeof value === 'object' && value !== null && 'range' in value;
const num = (value: Arg | undefined): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) return Number(value);
  return 0;
};
const text = (value: Arg | undefined): string => {
  if (value === undefined || value === null) return '';
  if (isRange(value)) return '';
  return String(value);
};
const truthy = (value: Arg | undefined): boolean => typeof value === 'number' ? value !== 0 : !!value && value !== '0';
const numbers = (args: Arg[]): number[] => args.flatMap(arg => isRange(arg) ? arg.range.map(value => num(value)) : [num(arg)]);
const values = (args: Arg[]): CellValue[] => args.flatMap(arg => isRange(arg) ? arg.range : [arg as CellValue]);

const REF = /^([A-Za-z]{1,3})([0-9]{1,7})$/;

function compare(op: string, a: number, b: number): boolean {
  switch (op) {
    case '=': return a === b;
    case '<>': return a !== b;
    case '<': return a < b;
    case '>': return a > b;
    case '<=': return a <= b;
    case '>=': return a >= b;
    default: return false;
  }
}

function callFunction(name: string, args: Arg[]): number | string {
  switch (name) {
    case 'SUM': return numbers(args).reduce((sum, value) => sum + value, 0);
    case 'AVERAGE': { const list = numbers(args); return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0; }
    case 'MIN': { const list = numbers(args); return list.length ? Math.min(...list) : 0; }
    case 'MAX': { const list = numbers(args); return list.length ? Math.max(...list) : 0; }
    case 'COUNT': return numbers(args).length;
    case 'COUNTA': return values(args).filter(value => value !== undefined && value !== '').length;
    case 'ROUND': { const factor = Math.pow(10, num(args[1])); return Math.round(num(args[0]) * factor) / factor; }
    case 'ABS': return Math.abs(num(args[0]));
    case 'IF': {
      const picked = truthy(args[0]) ? args[1] : args[2];
      if (isRange(picked)) return 0;
      return picked ?? 0;
    }
    case 'AND': return args.every(arg => truthy(arg)) ? 1 : 0;
    case 'OR': return args.some(arg => truthy(arg)) ? 1 : 0;
    default: return 0;
  }
}

function evaluateTokens(tokens: Token[], evalCell: (r: number, c: number) => CellValue): number | string {
  let pos = 0;
  const peek = (offset = 0) => tokens[pos + offset];
  const isOp = (value: string, offset = 0) => peek(offset)?.t === 'op' && (peek(offset) as { v: string }).v === value;

  function primary(): Arg {
    const token = tokens[pos];
    if (!token) return 0;
    if (token.t === 'num') { pos++; return token.v; }
    if (token.t === 'str') { pos++; return token.v; }
    if (token.t === 'op' && (token.v === '-' || token.v === '+')) {
      pos++;
      const value = num(primary());
      return token.v === '-' ? -value : value;
    }
    if (token.t === 'lp') {
      pos++;
      const value = expression();
      if (peek()?.t === 'rp') pos++;
      return value;
    }
    if (token.t === 'id') {
      pos++;
      if (peek()?.t === 'lp') {
        pos++;
        const args: Arg[] = [];
        if (peek()?.t !== 'rp') {
          while (peek()) {
            const first = peek(), second = peek(1), third = peek(2);
            if (first.t === 'id' && REF.test(first.v) && second?.t === 'colon' && third?.t === 'id' && REF.test(third.v)) {
              pos += 3;
              const a = REF.exec(first.v)!;
              const b = REF.exec(third.v)!;
              const r1 = Number(a[2]) - 1, r2 = Number(b[2]) - 1;
              const c1 = letterToCol(a[1]), c2 = letterToCol(b[1]);
              const range: CellValue[] = [];
              for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
                for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) range.push(evalCell(r, c));
              }
              args.push({ range });
            } else {
              args.push(expression());
            }
            if (peek()?.t === 'comma') { pos++; continue; }
            break;
          }
        }
        if (peek()?.t === 'rp') pos++;
        return callFunction(token.v.toUpperCase(), args);
      }
      const upper = token.v.toUpperCase();
      if (upper === 'TRUE') return 1;
      if (upper === 'FALSE') return 0;
      const ref = REF.exec(token.v);
      if (ref) return evalCell(Number(ref[2]) - 1, letterToCol(ref[1]));
      return 0;
    }
    pos++;
    return 0;
  }

  function power(): Arg {
    const base = primary();
    if (isOp('^')) { pos++; return Math.pow(num(base), num(power())); }
    return base;
  }
  function product(): Arg {
    let left = power();
    while (isOp('*') || isOp('/')) {
      const op = (tokens[pos] as { v: string }).v; pos++;
      const right = num(power());
      left = op === '*' ? num(left) * right : right === 0 ? 0 : num(left) / right;
    }
    return left;
  }
  function sum(): Arg {
    let left = product();
    while (isOp('+') || isOp('-')) {
      const op = (tokens[pos] as { v: string }).v; pos++;
      const right = num(product());
      left = op === '+' ? num(left) + right : num(left) - right;
    }
    return left;
  }
  function concat(): Arg {
    let left = sum();
    while (isOp('&')) { pos++; left = text(left) + text(sum()); }
    return left;
  }
  function comparison(): Arg {
    let left = concat();
    while (peek()?.t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes((peek() as { v: string }).v)) {
      const op = (tokens[pos] as { v: string }).v; pos++;
      const right = concat();
      left = compare(op, num(left), num(right)) ? 1 : 0;
    }
    return left;
  }
  function expression(): Arg { return comparison(); }
  const result = expression();
  if (isRange(result)) return 0;
  if (result === undefined || result === null) return 0;
  if (typeof result === 'number') return Number.isFinite(result) ? result : 0;
  return result;
}

export function evaluateSheet(sheet: ExcelSheet): CellValue[][] {
  const cache = new Map<string, CellValue>();
  const visiting = new Set<string>();

  function rawValue(r: number, c: number): ExcelCell | undefined {
    return sheet.rows[r]?.[c];
  }
  function evaluate(r: number, c: number): CellValue {
    const key = r + ',' + c;
    if (cache.has(key)) return cache.get(key);
    const cell = rawValue(r, c);
    const value = cell?.v;
    if (value === undefined || value === '') { cache.set(key, undefined); return undefined; }
    if (!isFormula(value)) { cache.set(key, value); return value; }
    if (visiting.has(key)) return 0;
    visiting.add(key);
    const result = evaluateTokens(tokenize(value.replace(/^=/, '')), evaluate);
    visiting.delete(key);
    cache.set(key, result);
    return result;
  }

  return sheet.rows.map((row, r) => Array.from({ length: sheet.columns.length }, (_, c) => evaluate(r, c)));
}
