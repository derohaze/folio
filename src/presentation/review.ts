import {chartRows, elementText, SLIDE_HEIGHT, SLIDE_WIDTH, type Deck} from './deck';

export type DeckIssue = {slideId:string; message:string};
function luminance(hex:string){
  return [1,3,5].reduce((sum,k,i)=>{const v=parseInt(hex.slice(k,k+2),16)/255;return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));},0);
}
export function reviewDeck(deck: Deck): DeckIssue[] {
  const issues: DeckIssue[] = [];
  const seen=new Set<string>();
  for (const slide of deck.slides) {
    const signature=slide.elements.flatMap(e=>e.type==='text'&&!e.binding&&!e.slideNumber&&e.text.trim().length>3?[e.text.trim()]:[]).join(' ');
    if(signature&&seen.has(signature))issues.push({slideId:slide.id,message:'Repeated content'});
    seen.add(signature);
    if(!slide.elements.some(e=>e.type!=='text'||e.binding||(!e.slideNumber&&e.text.trim())))issues.push({slideId:slide.id,message:'Empty slide'});
    for (const el of slide.elements) {
      if((el.type==='image'&&!deck.assets?.[el.asset])||(el.type==='logo'&&!deck.logo))issues.push({slideId:slide.id,message:'Missing image'});
      if (el.x < 0 || el.y < 0 || el.x+el.w > SLIDE_WIDTH+.001 || el.y+el.h > SLIDE_HEIGHT+.001)
        issues.push({slideId:slide.id,message:'Element extends beyond the slide.'});
      if (el.type === 'chart') {
        try { if (chartRows(deck,el).some(r => !Number.isFinite(r.value))) throw Error(); }
        catch { issues.push({slideId:slide.id,message:'Chart source is missing or invalid.'}); }
      }
      if (el.type === 'text') {
        try {
          const value = elementText(deck,el);
          const ink=luminance(el.color),bg=luminance(el.badge?deck.accent:slide.background);
          if((Math.max(bg,ink)+.05)/(Math.min(bg,ink)+.05)<(el.size>=18?3:4.5))issues.push({slideId:slide.id,message:'Low contrast'});
          if(/[ء-ي]/.test(value)&&el.align==='left')issues.push({slideId:slide.id,message:'Review Arabic alignment'});
          const capacity = Math.max(1,Math.floor(el.w*72 / (el.size*.55))) *
            Math.max(1,Math.floor(el.h*72 / (el.size*1.2)));
          if (value.length > capacity) issues.push({slideId:slide.id,message:'Text may overflow its box.'});
        } catch { issues.push({slideId:slide.id,message:'Text source is missing.'}); }
      }
    }
    for (let i=0;i<slide.elements.length;i++) for (let j=i+1;j<slide.elements.length;j++) {
      const a=slide.elements[i], b=slide.elements[j];
      if (a.x < b.x+b.w-.02 && a.x+a.w > b.x+.02 && a.y < b.y+b.h-.02 && a.y+a.h > b.y+.02)
        issues.push({slideId:slide.id,message:'Element boxes overlap.'});
    }
  }
  return issues;
}
