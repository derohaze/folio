import type { Deck, DeckElement, Slide } from './deck';
import {addSlideIcon} from './slideIcons';

type Photo = {id:string; file:string; tags:string[]; author:string; license:string; licenseUrl:string; source:string};
let index:Promise<Photo[]>|undefined;
const normalize = (s:string) => s.toLowerCase().normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'')
  .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي');
async function library():Promise<Photo[]> {
  index ||= fetch('/image-library/index.json').then(r => {
    if (!r.ok) throw Error('Image library unavailable');
    return r.json() as Promise<Photo[]>;
  }).catch(() => {index=undefined; return [];});
  return index;
}
export async function libraryPhoto(id:string):Promise<Photo|undefined>{return (await library()).find(p=>p.id===id);}
export async function findPhotos(query:string, used:Set<string> = new Set()):Promise<Photo[]> {
  const words = new Set(normalize(query).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2));
  const photos=await library();
  const generic=new Set(['egypt','مصر','معبد','temple','التمثال','المتحف','museum','night','ليلا']);
  const significant=(word:string)=>word.replace(/^ال/,'');
  const normalizedWords=new Set([...words].map(significant));
  const matches=photos.filter(p=>!used.has(p.id)).map(p=>({p,score:p.tags.slice(0,2)
    .reduce((score,tag)=>score+normalize(tag).split(/\s+/).filter(w=>!generic.has(w)&&!generic.has(significant(w))&&normalizedWords.has(significant(w))).length,0)}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.p);
  if(!matches.length && (/tourism|سياح|السياح/i.test(query) && /egypt|مصر/i.test(query) ||
    /لماذا مصر|why egypt|تنوع التجربة|diversity of the experience/i.test(query))) {
    const cover=photos.find(p=>p.tags[0]==='Giza pyramids'&&!used.has(p.id)) || photos.find(p=>!used.has(p.id));
    if(cover)matches.push(cover);
  }
  return matches;
}
export async function photoData(photo:Photo,cover=false,rtl=false):Promise<string> {
  const response=await fetch('/image-library/'+photo.file);
  if(!response.ok) throw Error('Image unavailable');
  const bitmap=await createImageBitmap(await response.blob());
  try {
    const scale=Math.min(1,1200/bitmap.width,900/bitmap.height);
    const canvas=document.createElement('canvas');
    canvas.width=cover?1200:Math.round(bitmap.width*scale); canvas.height=cover?675:Math.round(bitmap.height*scale);
    const ctx=canvas.getContext('2d'); if(!ctx) throw Error('Image processing unavailable');
    if(cover){
      const ratio=Math.max(canvas.width/bitmap.width,canvas.height/bitmap.height);
      const w=bitmap.width*ratio,h=bitmap.height*ratio;
      ctx.drawImage(bitmap,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
      const shade=ctx.createLinearGradient(0,0,canvas.width,0);
      shade.addColorStop(0,rtl?'rgba(15,19,25,.18)':'rgba(15,19,25,.72)');
      shade.addColorStop(1,rtl?'rgba(15,19,25,.72)':'rgba(15,19,25,.28)');
      ctx.fillStyle=shade;ctx.fillRect(0,0,canvas.width,canvas.height);
    }else ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.78);
  } finally {bitmap.close();}
}
export async function illustrateSlide(deck:Deck, slide:Slide, query:string, used:Set<string>):Promise<{deck:Deck;slide:Slide}> {
  const photo=(await findPhotos(query,used))[0];
  if(!photo) return slide.layout==='cover'?{deck,slide}:addSlideIcon(deck,slide,query);
  const cover=slide.layout==='cover';
  const data=await photoData(photo,cover,deck.language==='ar');
  used.add(photo.id);
  const ar=deck.language==='ar';
  const sourceText=slide.elements.filter((e):e is Extract<DeckElement,{type:'text'}>=>e.type==='text'&&!e.badge&&!e.slideNumber);
  const x=ar?5.55:.65;
  const elements:DeckElement[]=cover?sourceText.map(e=>({...e,x:ar?5.5:.8,w:7,size:Math.min(e.size,40),color:'#FFFFFF'})):
    sourceText.slice(0,1).map(e=>({...e,x,y:.6,w:7.1,h:1.35,size:Math.min(e.size,32)}));
  if(!cover&&sourceText.length>1){
    const body=sourceText.slice(1).filter(e=>!/^\d{1,2}$/.test(e.text)).map(e=>e.text).join('\n');
    const base=sourceText[1];let size=Math.min(base.size,22);
    while(size>13&&Math.ceil(body.length/Math.max(1,Math.floor(72*7.1/(size*.58))))*size*1.3>72*4.5)size--;
    elements.push({...base,text:body,x,y:2.2,w:7.1,h:4.5,size});
  }
  const image:DeckElement={id:slide.id+'-photo',type:'image',asset:photo.id,alt:photo.tags[0],
    x:cover?0:ar?.35:8.05,y:cover?0:1.65,w:cover?13.333333:4.9,h:cover?7.5:4.9};
  if(cover)elements.unshift(image);else elements.push(image);
  const notes=[slide.notes,photo.author+' · '+photo.license+' · '+photo.source+
    (photo.licenseUrl?' · '+photo.licenseUrl:'')+' · Resized'].filter(Boolean).join('\n');
  return {deck:{...deck,assets:{...deck.assets,[photo.id]:data}},slide:{...slide,elements,notes}};
}
