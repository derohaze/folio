import type {Deck, DeckElement, Slide} from './deck';

type Text=Extract<DeckElement,{type:'text'}>;
function overlaps(a:Text,b:Text){
  return a.x<b.x+b.w-.05&&a.x+a.w>b.x+.05&&a.y<b.y+b.h-.05&&a.y+a.h>b.y+.05;
}
function fit(text:string,w:number,h:number,size:number){
  while(size>12&&Math.ceil(text.length/Math.max(1,Math.floor(72*w/(size*.58))))*size*1.3>72*h)size--;
  return size;
}
export function reflowPhotoSlide(slide:Slide,rtl:boolean,photoId:string):Slide{
  if(slide.layout==='cover')return slide;
  const texts=slide.elements.filter((e):e is Text=>e.type==='text'&&!e.slideNumber&&!e.badge);
  if(!texts.length)return slide;
  const title=texts[0],labels=texts.slice(1).filter(e=>/^\d{1,2}$/.test(e.text));
  const body=texts.slice(1).filter(e=>!/^\d{1,2}$/.test(e.text));
  const x=rtl?5.55:.65,w=7.1,top=2.1,height=4.65;
  const replacements=new Map<string,Text>();
  replacements.set(title.id,{...title,x,y:.55,w,h:1.35,size:fit(title.text,w,1.35,Math.min(title.size,32))});
  const row=height/Math.max(1,body.length);
  body.forEach((e,i)=>{
    const label=labels[i],space=label?.65:0,bw=w-space;
    replacements.set(e.id,{...e,x:x+(rtl?0:space),y:top+i*row,w:bw,h:Math.max(.2,row-.15),
      size:fit(e.text,bw,Math.max(.2,row-.15),Math.min(e.size,24))});
    if(label)replacements.set(label.id,{...label,x:rtl?x+bw:x,y:top+i*row,w:.6,h:Math.min(.6,row),size:16});
  });
  return {...slide,elements:slide.elements.map(e=>e.id===photoId?{...e,x:rtl?.35:8.05,y:1.65,w:4.9,h:4.9}:replacements.get(e.id)||e)};
}
function repairSlide(slide:Slide,rtl:boolean):Slide{
  const photo=slide.elements.find(e=>e.type==='image'&&e.id===slide.id+'-photo');
  const texts=slide.elements.filter((e):e is Text=>e.type==='text'&&!e.slideNumber&&!e.badge);
  if(!photo||!texts.some((a,i)=>texts.slice(i+1).some(b=>overlaps(a,b))))return slide;
  return reflowPhotoSlide(slide,rtl,photo.id);
}
export function repairPhotoLayout(deck:Deck):Deck|undefined{
  if(deck.task||deck.generation)return;
  const slides=deck.slides.map(s=>repairSlide(s,deck.language==='ar'));
  if(slides.every((s,i)=>s===deck.slides[i]))return;
  const before={slides:deck.slides,sourceKey:deck.sourceKey,accent:deck.accent,theme:deck.theme,logo:deck.logo};
  return {...deck,slides,revision:deck.revision+1,undo:[...deck.undo,before].slice(-12),redo:[]};
}
