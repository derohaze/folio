import { chartRows, type Deck, type DeckElement } from './deck';

export function chartGeometry(deck: Deck, chart: Extract<DeckElement, {type:'chart'}>, width: number, height: number) {
  const rows = chartRows(deck, chart);
  const left = Math.min(52, width * .14), right = Math.min(20, width * .05);
  const top = Math.min(24, height * .1), bottom = Math.min(42, height * .22);
  const w = Math.max(1,width-left-right), h = Math.max(1,height-top-bottom);
  const min = Math.min(0,...rows.map(r => r.value)), max = Math.max(1,...rows.map(r => r.value));
  const y = (value: number) => top + (max-value)/(max-min)*h;
  const step = w / Math.max(1,rows.length), base = y(0);
  const points = rows.map((row, i) => ({
    x:left + step*(i+.5), y:y(row.value), base, width:step*.58,
    color:chart.pointColors[row.id] || chart.color, label:row.label, value:row.value,
    showLabel:i % Math.max(1,Math.ceil(rows.length/12)) === 0,
  }));
  return {left, right:width-right, top, bottom:height-bottom, base, points, width, height};
}
