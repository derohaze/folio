import type {Deck, Slide} from './deck';

export type Decoration = {x:number; y:number; w:number; h:number; color:string};
function tint(hex: string) {
  return '#' + [1,3,5].map(i => Math.round(parseInt(hex.slice(i,i+2),16)*.045 + 255*.955).toString(16).padStart(2,'0')).join('');
}
/** Shared, non-editable background shapes for the slide renderer and exports. */
export function slideDecorations(deck: Deck, slide: Slide): Decoration[] {
  const accent = deck.accent;
  if(deck.theme){
    const ar=deck.language==='ar', shapes:Decoration[]=[];
    const rect=(x:number,y:number,w:number,h:number,color=accent)=>shapes.push({x:ar?13.333333-x-w:x,y,w,h,color});
    if(deck.theme==='Nile'){
      const gold='#B38B45', pale='#E8D9B8';
      if(['cover','hero','product'].includes(slide.layout)){
        rect(9.15,0,4.183333,7.5);
        for(let i=0;i<6;i++){
          rect(9.4+i*.59,7.05-i*.37,.43,.08+i*.37,gold);
        }
        rect(.85,1.15,1.65,.075,gold);
      }else{
        rect(.6,.45,.055,1.1,gold);
        rect(.75,1.64,11.8,.025,pale);
        if(['process','timeline','roadmap','comparison','summary','swot','team'].includes(slide.layout)){
          for(let i=0;i<3;i++)rect(.85+i*3.9,6.55,3.45,.055,i===1?gold:accent);
        }
        rect(.75,7.19,11.8,.025,pale);
      }
      return shapes;
    }
    if(['cover','hero','product'].includes(slide.layout)){
      rect(9,0,4.333333,7.5);
      rect(.85,1.1,1.3,.08);
      for(let i=0;i<7;i++)rect(9+i*.6,7-i*.3,.47,.5+i*.3,tint(accent));
    }else if(slide.layout==='quote'||slide.layout==='conclusion')rect(.58,1,.095,5.3);
    else {rect(.75,1.58,2.4,.055);rect(0,0,.1,7.5);}
    return shapes;
  }
  const base: Decoration[] = [
    {x:0,y:0,w:.14,h:7.5,color:accent},
    {x:.65,y:1.45,w:1.5,h:.045,color:accent},
    {x:.65,y:6.85,w:12,h:.012,color:'#D9E0EA'},
  ];
  if (slide.layout === 'cover') base.unshift({x:.65,y:2.1,w:11.9,h:2.8,color:tint(accent)});
  if (slide.layout === 'summary' || slide.layout === 'metric' || slide.layout === 'growth' || slide.layout === 'conclusion') {
    base.unshift({x:.65,y:1.7,w:11.9,h:4.85,color:tint(accent)});
    base.push({x:.65,y:1.7,w:.045,h:4.85,color:accent});
  }
  return base;
}
