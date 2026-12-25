import { chartGeometry } from './chartGeometry';
import {slideDecorations} from './decorations';
import { chartRows, elementText, sourceOf, SLIDE_HEIGHT, SLIDE_WIDTH, type Deck } from './deck';
export {buildSourceCopy} from './source';

const rtl = (text: string) => /[\u0600-\u06ff]/.test(text);
const hex = (color: string) => color.replace('#','');
function imageSize(data:string):{width:number;height:number} {
  const bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0));
  const view=new DataView(bytes.buffer);
  if(data.startsWith('data:image/png'))return {width:view.getUint32(16),height:view.getUint32(20)};
  if(bytes[0]===0xff&&bytes[1]===0xd8){
    let i=2;
    while(i+8<bytes.length){
      if(bytes[i++]!==0xff)break;
      const marker=bytes[i++],length=view.getUint16(i);
      if([0xc0,0xc1,0xc2,0xc3].includes(marker))return {height:view.getUint16(i+3),width:view.getUint16(i+5)};
      if(length<2)break;
      i+=length;
    }
  }
  throw Error('Unsupported image');
}
export async function buildPptx(deck: Deck): Promise<Blob> {
  const {default: PptxGenJS} = await import('pptxgenjs');
  const ppt = new PptxGenJS();
  ppt.defineLayout({name:'FOLIO', width:SLIDE_WIDTH, height:SLIDE_HEIGHT});
  ppt.layout = 'FOLIO'; ppt.author = 'Folio'; ppt.subject = 'Source-linked presentation';
  for (const slide of deck.slides) {
    const out = ppt.addSlide(); out.background = {color:hex(slide.background)};
    if(slide.notes) out.addNotes(slide.notes);
    for (const d of slideDecorations(deck,slide))
      out.addShape(ppt.ShapeType.rect,{x:d.x,y:d.y,w:d.w,h:d.h,fill:{color:hex(d.color)},line:{color:hex(d.color),transparency:100}});
    for (const el of slide.elements) {
      const box = {x:el.x,y:el.y,w:el.w,h:el.h};
      if (el.type === 'text') {
        const value = elementText(deck, el);
        out.addText(value, {...box, fontFace:'IBM Plex Sans Arabic', fontSize:el.size, color:hex(el.color),
          bold:el.bold, align:el.align || (rtl(value) ? 'right' : 'left'), valign:'middle', margin:0, rtlMode:rtl(value),
          lang:rtl(value) ? 'ar-SA' : 'en-US', breakLine:false});
      } else if (el.type==='image'|| (el.type === 'logo' && deck.logo)) {
        const data=el.type==='image'?deck.assets?.[el.asset]:deck.logo;
        if(!data) throw Error('Missing image');
        const dimensions=imageSize(data), ratio=dimensions.width/dimensions.height;
        const w = Math.min(box.w, box.h * ratio), h = w / ratio;
        out.addImage({data,x:box.x+(box.w-w)/2,y:box.y+(box.h-h)/2,w,h});
      } else if (el.type === 'chart') {
        const rows = chartRows(deck,el);
        out.addChart(el.chartType === 'column' ? ppt.ChartType.bar : ppt.ChartType.line,
          [{name:sourceOf(deck).valueLabel || 'Values', labels:rows.map(r => r.label), values:rows.map(r => r.value)}],
          {...box, barDir:'col', barGrouping:'clustered', showLegend:false, showTitle:false,
            showValue:true, chartColors:rows.map(r => hex(el.pointColors[r.id] || el.color)),
            lineDataSymbol:'circle', lineDataSymbolSize:6, lineSize:2,
            catAxisLabelFontFace:'IBM Plex Sans Arabic', catAxisLabelFontSize:12,
            valAxisLabelFontSize:11});
      }
    }
  }
  const data = await ppt.write({outputType:'arraybuffer', compression:true});
  if (!(data instanceof ArrayBuffer)) throw Error('PowerPoint export failed.');
  return new Blob([data], {type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
}
const q = (value: string) => JSON.stringify(value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,''));
const pt = (n: number) => Number(n.toFixed(3)) + 'pt';
const place = (x: number, y: number, content: string) =>
  '#place(top + left, dx: ' + pt(x) + ', dy: ' + pt(y) + ')[' + content + ']\n';
function label(text: string, size: number, color: string, bold = false) {
  return '#text(font: "IBM Plex Sans Arabic", size: ' + pt(size) + ', fill: rgb(' + q(color) +
    '), weight: ' + q(bold ? 'bold' : 'regular') + ', dir: ' + (rtl(text) ? 'rtl' : 'ltr') + ', ' + q(text) + ')';
}
/** Fixed 16:9 pages with the same coordinates used by the editor. */
export function deckTypst(deck: Deck): string {
  const pages = deck.slides.map(slide => {
    let output = '#set page(fill: rgb(' + q(slide.background) + '))\n';
    for (const d of slideDecorations(deck,slide))
      output += place(d.x*72,d.y*72,'#rect(width: ' + pt(d.w*72) + ', height: ' + pt(d.h*72) + ', fill: rgb(' + q(d.color) + '), stroke: none)');
    for (const el of slide.elements) {
      const x = el.x*72, y = el.y*72, w = el.w*72, h = el.h*72;
      if (el.type === 'text') {
        const value = elementText(deck,el);
        output += place(x,y,'#box(width: ' + pt(w) + ', height: ' + pt(h) + ', clip: true)[' +
          '#align(' + (el.align || (rtl(value) ? 'right' : 'left')) + ')[' + label(value,el.size,el.color,el.bold) + ']]');
      } else if(el.type==='image') {
        const data=deck.assets?.[el.asset];
        if(!data)throw Error('Missing image');
        const ext=data.startsWith('data:image/jpeg')?'jpg':'png';
        output+=place(x,y,'#image('+q('img-'+Object.keys(deck.assets||{}).indexOf(el.asset)+'.'+ext)+', width: '+pt(w)+', height: '+pt(h)+', fit: "contain")');
      } else if (el.type === 'logo' && deck.logo) {
        output += place(x,y,'#image("logo.png", width: ' + pt(w) + ', height: ' + pt(h) + ', fit: "contain")');
      } else if (el.type === 'chart') {
        const g = chartGeometry(deck,el,w,h);
        output += place(x+g.left,y+g.base,'#line(length: ' + pt(g.right-g.left) + ', stroke: 0.8pt + rgb("#A9B4C4"))');
        g.points.forEach((p,i) => {
          if (el.chartType === 'column') {
            output += place(x+p.x-p.width/2,y+Math.min(p.y,p.base),
              '#rect(width: ' + pt(p.width) + ', height: ' + pt(Math.max(.5,Math.abs(p.y-p.base))) + ', fill: rgb(' + q(p.color) + '), stroke: none)');
          } else {
            if (i) {
              const prev = g.points[i-1];
              output += place(x,y,'#line(start: (' + pt(prev.x) + ', ' + pt(prev.y) + '), end: (' +
                pt(p.x) + ', ' + pt(p.y) + '), stroke: 2pt + rgb(' + q(el.color) + '))');
            }
            output += place(x+p.x-3,y+p.y-3,'#circle(radius: 3pt, fill: rgb(' + q(p.color) + '), stroke: none)');
          }
          if (p.showLabel) {
            const labelWidth = Math.min(110, (g.right-g.left) / Math.max(1,g.points.length) * 1.8);
            output += place(x+p.x-labelWidth/2,y+g.bottom+6,'#box(width: ' + pt(labelWidth) + ')[#align(center)[' + label(p.label,11,'#46576D') + ']]');
          }
          if (g.points.length <= 12) output += place(x+p.x-22,y+Math.max(0,p.y-17),
            '#box(width: 44pt)[#align(center)[' + label(String(p.value),11,'#18253B') + ']]');
        });
      }
    }
    return output;
  });
  return '#set page(width: 960pt, height: 540pt, margin: 0pt)\n' + pages.join('\n#pagebreak()\n');
}
export async function buildDeckPdf(deck: Deck): Promise<Blob> {
  const {renderTypst} = await import('../templates/renderPdf');
  const logo = deck.logo ? Array.from(atob(deck.logo.split(',')[1]), c => c.charCodeAt(0)) : null;
  const images=Object.values(deck.assets||{}).map((data,i)=>({name:`img-${i}.${data.startsWith('data:image/jpeg')?'jpg':'png'}`,bytes:Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0))}));
  const bytes = await renderTypst(deckTypst(deck),logo,images);
  return new Blob([bytes as BlobPart], {type:'application/pdf'});
}
