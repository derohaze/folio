import {applyCommand, chartRows, type Command, type Deck, type DeckOp} from './deck';

export function chartProposal(deck: Deck, slideId: string, elementId: string, args: unknown): Command {
  const element = deck.slides.find(s => s.id === slideId)?.elements.find(e => e.id === elementId);
  if (!element || element.type !== 'chart' || element.locked) throw Error('Select an unlocked chart.');
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw Error('Invalid chart proposal.');
  const obj = args as Record<string, unknown>;
  if (Object.keys(obj).some(k => !['chartType','pointId','fill'].includes(k)) ||
      !['line','column','unchanged'].includes(String(obj.chartType)) ||
      typeof obj.pointId !== 'string' || typeof obj.fill !== 'string') throw Error('Invalid chart proposal.');
  const ops: DeckOp[] = [];
  if (obj.chartType !== 'unchanged') ops.push({type:'chart.setType',id:elementId,value:obj.chartType as 'line'|'column'});
  if (obj.pointId || obj.fill) {
    if (!obj.pointId || !/^#[0-9a-f]{6}$/i.test(obj.fill)) throw Error('Choose a valid point and color.');
    ops.push({type:'chart.setPointStyle',id:elementId,seriesId:element.seriesId,categoryId:obj.pointId,fill:obj.fill});
  }
  const command: Command = {baseRevision:deck.revision,operationId:crypto.randomUUID(),
    scope:{slideId,elementIds:[elementId]},ops};
  applyCommand(deck,command);
  return command;
}
/** Offline commands support chart type and an explicitly named point color. */
export function localChartProposal(deck: Deck, slideId: string, elementId: string, request: string): Command {
  const el = deck.slides.find(s => s.id === slideId)?.elements.find(e => e.id === elementId);
  if (!el || el.type !== 'chart') throw Error('Select an unlocked chart.');
  const lower = request.toLowerCase();
  const chartType = /أعمدة|اعمدة|عمودي|columns?|bar chart|bars\b/i.test(lower) ? 'column' :
    /خطوط|خطي|line chart|\bline\b/i.test(lower) ? 'line' : 'unchanged';
  const colors: [RegExp,string][] = [
    [/أخضر|اخضر|\bgreen\b/i,'#16A34A'], [/أحمر|احمر|\bred\b/i,'#DC2626'],
    [/أزرق|ازرق|\bblue\b/i,'#2563EB'], [/بنفسجي|\bpurple\b/i,'#7C3AED'],
    [/برتقالي|\borange\b/i,'#EA580C'], [/أصفر|اصفر|\byellow\b/i,'#CA8A04'],
  ];
  const fill = /#[0-9a-f]{6}\b/i.exec(lower)?.[0] || colors.find(([pattern]) => pattern.test(lower))?.[1] || '';
  let pointId = '';
  if (fill) {
    const rows = chartRows(deck,el);
    let matches = rows.filter(row => {
      const label = [...row.label].map(c => '\\^$.*+?()[]{}|'.includes(c) ? '\\' + c : c).join('');
      return new RegExp('(?<![\\p{L}\\p{N}])' + label + '(?![\\p{L}\\p{N}])','iu').test(lower);
    });
    if (!matches.length && /أعلى قيمة|اعلى قيمة|الأعلى|الاعلى|highest|maximum|largest/i.test(lower)) {
      const max = Math.max(...rows.map(row => row.value));
      matches = rows.filter(row => row.value === max);
    }
    if (!matches.length && /أقل قيمة|اقل قيمة|الأدنى|الادنى|lowest|minimum|smallest/i.test(lower)) {
      const min = Math.min(...rows.map(row => row.value));
      matches = rows.filter(row => row.value === min);
    }
    if (!matches.length) {
      const quarter = [/ربع الأول|ربع الاول|\bq1\b|first quarter/i, /ربع الثاني|\bq2\b|second quarter/i,
        /ربع الثالث|\bq3\b|third quarter/i, /ربع الرابع|\bq4\b|fourth quarter/i];
      const index = quarter.findIndex(pattern => pattern.test(lower));
      if (index >= 0) matches = rows.filter(row => quarter[index].test(row.label));
    }
    if (matches.length !== 1) throw Error('Name one source category or choose its color in Properties.');
    pointId = matches[0].id;
  }
  if (chartType === 'unchanged' && !fill) throw Error('Specify a chart type or a category color.');
  return chartProposal(deck,slideId,elementId,{chartType,pointId,fill});
}
