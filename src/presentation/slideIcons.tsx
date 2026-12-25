import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Compass, Landmark, Waves, Mountain, Map as MapIcon, Utensils, ShoppingBag, Plane, HeartPulse, Leaf,
  Camera, CalendarDays, TrainFront, Smartphone, BatteryCharging, Car, Zap, Gauge, ChartNoAxesCombined,
  Users, ShieldCheck, Lightbulb, Route, BookOpen, type LucideIcon} from 'lucide-react';
import type {Deck, DeckElement, Slide} from './deck';

// Lucide icons are distributed under the ISC license. The rendered icons are embedded
// as image objects so that the same artwork is available to every export.
const icons:[RegExp,LucideIcon,string][]=[
  [/هرم|أهرام|اهرام|معبد|آثار|اثار|حضار|museum|temple|pyramid|heritage|ancient/i,Landmark,'landmark'],
  [/شاطئ|شواطئ|بحر|غوص|مرجان|beach|ocean|marine|sea\b/i,Waves,'waves'],
  [/صحراء|صحرا|جبال|مغامر|desert|mountain|adventure/i,Mountain,'mountain'],
  [/طعام|مطبخ|أطباق|اكل|أكل|غداء|food|cuisine|meal/i,Utensils,'utensils'],
  [/تسوق|حرف|سوق|shopping|craft|market/i,ShoppingBag,'shopping'],
  [/علاج|استشفاء|صحي|health|medical|wellness/i,HeartPulse,'health'],
  [/استدام|بيئ|sustainab|environment/i,Leaf,'leaf'],
  [/موسم|توقيت|جدول|season|calendar|schedule/i,CalendarDays,'calendar'],
  [/قطار|نقل|بنية تحتية|train|transport|infrastructure/i,TrainFront,'train'],
  [/رقمي|تطبيق|digital|mobile|app\b/i,Smartphone,'mobile'],
  [/سيار|مركب|electric vehicle|\bEV\b|automotive/i,Car,'car'],
  [/بطاري|شحن|battery|charging/i,BatteryCharging,'battery'],
  [/طاقة|كهرب|energy|electricity/i,Zap,'energy'],
  [/نمو|مؤشر|نسب|growth|metric|trend/i,ChartNoAxesCombined,'chart'],
  [/سلامة|أمان|مخاطر|safety|security|risk/i,ShieldCheck,'shield'],
  [/سرعة|أداء|performance|speed/i,Gauge,'gauge'],
  [/رحلة|مسار|route|journey|itinerary/i,Route,'route'],
  [/سفر|طيران|flight|travel/i,Plane,'plane'],
  [/خريطة|وجهة|map|destination/i,MapIcon,'map'],
  [/فريق|زوار|ناس|people|team|visitor/i,Users,'users'],
  [/فكرة|فرصة|idea|opportunity/i,Lightbulb,'idea'],
  [/صور|تصوير|photo|camera/i,Camera,'camera'],
  [/كتاب|تعليم|education|book/i,BookOpen,'book'],
];
const cache=new Map<string,Promise<string>>();
function renderIcon(Icon:LucideIcon,color:string):Promise<string>{
  const key=Icon.displayName+color;
  let value=cache.get(key);
  if(!value){
    value=new Promise<string>((resolve,reject)=>{
      const svg=renderToStaticMarkup(<Icon color={color} size={256} strokeWidth={1.5}/>);
      const image=new Image();
      image.onload=()=>{
        const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
        const ctx=canvas.getContext('2d');
        if(!ctx){reject(Error('Icon rendering unavailable'));return;}
        ctx.drawImage(image,0,0,256,256);resolve(canvas.toDataURL('image/png'));
      };
      image.onerror=()=>reject(Error('Icon rendering unavailable'));
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    });
    cache.set(key,value);
  }
  return value;
}
export async function addSlideIcon(deck:Deck,slide:Slide,query:string):Promise<{deck:Deck;slide:Slide}>{
  if(slide.elements.some(e=>e.type==='image'))return {deck,slide};
  const match=icons.find(([pattern])=>pattern.test(query))||[/./,Compass,'compass'] as [RegExp,LucideIcon,string];
  const [,Icon,name]=match,asset='icon-'+name+'-'+deck.accent.slice(1);
  const data=deck.assets?.[asset]||await renderIcon(Icon,deck.accent);
  const ar=deck.language==='ar',elements:DeckElement[]=slide.elements.map(e=>{
    if(e.type!=='text'||e.slideNumber||e.badge)return e;
    // Reserve space beside the body for an illustration on single-column layouts.
    if(e.y>=1.8&&e.h>=2){
      const w=Math.min(e.w,8.4);
      return {...e,x:ar?e.x+e.w-w:e.x,w};
    }
    return e;
  });
  const hasSpace=slide.elements.some(e=>e.type==='text'&&!e.slideNumber&&e.y>=1.8&&e.h>=2);
  const icon:DeckElement={id:slide.id+'-icon',type:'image',asset,alt:'Lucide '+name,
    x:hasSpace?(ar?.8:10.4):(ar?.25:12.25),y:hasSpace?2.5:.4,w:hasSpace?2.15:.7,h:hasSpace?2.15:.7};
  elements.push(icon);
  return {deck:{...deck,assets:{...deck.assets,[asset]:data}},slide:{...slide,elements}};
}
