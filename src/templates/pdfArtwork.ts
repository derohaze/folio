import {
  Analytics01Icon, BookOpen01Icon, Briefcase01Icon, Calendar03Icon,
  ChartLineData01Icon, Compass01Icon, Globe02Icon, Idea01Icon, Layers01Icon,
  Leaf01Icon, SparklesIcon, Target01Icon, Task01Icon,
} from '@hugeicons/core-free-icons';
import type { ModernDesign } from './templateCatalog';

const icons = {
  globe: Globe02Icon, sparkles: SparklesIcon, layers: Layers01Icon, leaf: Leaf01Icon,
  book: BookOpen01Icon, chart: ChartLineData01Icon, target: Target01Icon,
  idea: Idea01Icon, compass: Compass01Icon, briefcase: Briefcase01Icon,
  analytics: Analytics01Icon, calendar: Calendar03Icon, task: Task01Icon,
};
type IconName = keyof typeof icons;
const attr = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const svg = (w: number, h: number, content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${content}</svg>`;

// The free Hugeicons stroke paths are embedded in the PDF as vectors.
export function iconArtwork(name: IconName, color: string) {
  const shapes = icons[name].map(([tag, properties]) => {
    const attrs = Object.entries(properties).filter(([key]) => key !== 'key').map(([key, value]) => {
      const xmlKey = ({strokeWidth: 'stroke-width', strokeLinecap: 'stroke-linecap',
        strokeLinejoin: 'stroke-linejoin', fillRule: 'fill-rule', clipRule: 'clip-rule'} as Record<string,string>)[key] || key;
      return `${xmlKey}="${attr(String(value).replaceAll('currentColor', color))}"`;
    }).join(' ');
    return `<${tag} ${attrs}/>`;
  }).join('');
  return svg(24, 24, `<g fill="none">${shapes}</g>`);
}

export function sectionIcon(title: string, fallback: IconName): IconName {
  if (/مؤشر|زيار|أداء|نتائج|performance|metrics|data|analytics/i.test(title)) return 'analytics';
  if (/خطة|موعد|جدول|schedule|plan|calendar/i.test(title)) return 'calendar';
  if (/أعمال|أولويات|مهام|متابعة|task|work|priorit/i.test(title)) return 'task';
  return fallback;
}

const path = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const circle = (x: number, y: number, r: number, color: string, width: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="${width}"/>`;

// All coordinates are in A4 proportions. Cover artwork stays clear of the title area.
export function pageArtwork(d: ModernDesign, cover: boolean, accent: string) {
  const a = accent, b = d.secondary;
  let art = '';
  if (!cover) {
    const top = {
      tidal: 'M0 0H210V5Q150 15 100 6T0 9Z',
      aurora: 'M0 0H210V4Q160 13 115 5T0 10Z',
      blueprint: 'M0 0H210V3H0Z M15 3H16V12H15Z M194 3H195V12H194Z',
      terra: 'M0 0H210V5Q160 0 130 8T0 6Z',
      folio: 'M0 0H210V2H0Z M0 5H210V5.7H0Z',
      pulse: 'M0 0H210V4Q158 14 106 6T0 7Z',
      orbit: 'M0 0H210V3Q175 15 145 5H0Z',
      studio: 'M0 0H210V4H0Z M0 6H48V7H0Z',
      horizon: 'M0 0H210V4Q160 12 105 6T0 9Z',
      prism: 'M0 0H210V4L170 8H0Z',
      editorial: 'M0 0H210V2.5H0Z M0 5.5H62V6.1H0Z',
      poster: 'M0 0H210V7Q150 3 90 7T0 5Z',
      swiss: 'M0 0H210V1.6H0Z M0 5H16V10H0Z',
    }[d.id];
    const bottom = {
      tidal: 'M0 293Q60 285 110 293T210 289V297H0Z',
      aurora: 'M0 294Q85 285 143 292T210 290V297H0Z',
      blueprint: 'M0 294H210V297H0Z M15 286H16V294H15Z M194 286H195V294H194Z',
      terra: 'M0 295Q48 282 100 294T210 291V297H0Z',
      folio: 'M0 291H210V291.7H0Z M0 295H210V297H0Z',
      pulse: 'M0 293Q34 285 70 293T140 293T210 289V297H0Z',
      orbit: 'M0 295Q130 295 170 288T210 292V297H0Z',
      studio: 'M0 294H210V297H0Z M0 289H35V291H0Z',
      horizon: 'M0 291Q38 285 78 292T158 292T210 289V297H0Z',
      prism: 'M0 294L63 287 120 293 210 288V297H0Z',
      editorial: 'M0 292H210V292.6H0Z M178 287H188V297H178Z',
      poster: 'M0 286L40 297H0Z M150 290H210V297H150Z',
      swiss: 'M0 293.5H210V295H0Z M190 284H200V289H190Z',
    }[d.id];
    art = path(top, a) + path(bottom, b);
    return svg(210, 297, art);
  }
  switch (d.id) {
    case 'tidal':
      art = path('M0 0H210V40Q160 72 105 42T0 53Z', a) +
        path('M0 0H210V23Q153 58 100 30T0 39Z', b) +
        path('M0 257Q55 229 110 260T210 243V297H0Z', a) +
        path('M0 273Q63 245 117 273T210 256V297H0Z', b);
      break;
    case 'aurora':
      art = path('M0 0H210V48Q148 23 103 51T0 45Z', a) +
        path('M0 0H210V20Q140 49 89 24T0 27Z', b) +
        [26,34,42,50,58].map(r => circle(180, 292, r, b, 1.4)).join('') +
        path('M0 282Q65 255 125 283T210 273V297H0Z', a);
      break;
    case 'blueprint':
      art = path('M0 0H210V53H0Z M0 245H210V297H0Z', a) +
        Array.from({length: 22}, (_,i) => `<path d="M${i*10} 0V53 M${i*10} 245V297" stroke="${b}" stroke-width=".35"/>`).join('') +
        Array.from({length: 12}, (_,i) => `<path d="M0 ${i*10}H210 M0 ${245+i*10}H210" stroke="${b}" stroke-width=".35"/>`).join('');
      break;
    case 'terra':
      art = path('M0 0H210V39Q160 14 126 52T0 43Z', a) +
        path('M0 0H210V18Q156 3 114 31T0 28Z', b) +
        [0,8,16,24].map(n => path(`M${-30+n} 297 Q${26+n} 220 ${82+n} 297Z`, n === 24 ? a : b)).join('') +
        path('M108 297Q163 238 210 266V297Z', a);
      break;
    case 'folio':
      art = path('M0 0H210V11H0Z M0 280H210V297H0Z', a) +
        path('M0 17H210V18H0Z M0 275H210V276H0Z', b) +
        [0,4,8,12].map(n => path(`M${12+n} 26V65H${13+n}V26Z M${197-n} 232V270H${198-n}V232Z`, b)).join('');
      break;
    case 'pulse':
      art = path('M0 0H210V36Q165 59 125 33T0 42Z', a) +
        path('M0 0H210V17Q165 40 125 15T0 24Z', b) +
        path('M0 260Q38 244 69 267T143 261T210 253V297H0Z', b) +
        path('M0 274Q38 258 69 280T143 273T210 266V297H0Z', a);
      break;
    case 'orbit':
      art = path('M0 0H210V37Q155 47 114 32T0 46Z', a) +
        [15,24,33,42,51,60].map(r => circle(12, 0, r, b, 1.2)).join('') +
        path('M0 283Q90 242 151 268T210 266V297H0Z', a) +
        [20,29,38,47,56].map(r => circle(204, 298, r, b, 1.2)).join('');
      break;
    case 'studio':
      art = path('M0 0H210V33H0Z M0 263H210V297H0Z', a) +
        Array.from({length: 12}, (_,i) => `<rect x="${i*19-7}" y="${i%2 ? 13 : 4}" width="13" height="13" rx="3" fill="${b}"/>`).join('') +
        Array.from({length: 12}, (_,i) => `<rect x="${i*19-7}" y="${i%2 ? 277 : 268}" width="13" height="13" rx="3" fill="${b}"/>`).join('');
      break;
    case 'horizon':
      art = path('M0 0H210V50Q167 63 130 36T0 48Z', a) +
        path('M0 0H210V23Q167 36 130 14T0 26Z', b) +
        path('M0 273Q40 244 80 266Q124 290 157 262Q187 240 210 254V297H0Z', b) +
        path('M0 283Q40 255 80 277Q124 296 157 274Q187 254 210 265V297H0Z', a);
      break;
    case 'prism':
      art = path('M0 0H210V30L151 48 88 27 0 49Z', a) +
        path('M0 0H115L88 27 0 49Z M151 48L210 30V0Z', b) +
        path('M0 261L69 246 126 272 210 251V297H0Z', b) +
        path('M0 282L69 260 126 285 210 264V297H0Z', a);
      break;
    case 'editorial':
      art = path('M0 0H64V297H0Z', a) +
        path('M64 0H69V297H64Z', b) +
        path('M84 36H196V37H84Z M84 262H196V263H84Z', b) +
        path('M174 272H188V286H174Z', a) +
        path('M84 250H132V251.5H84Z', a);
      break;
    case 'poster':
      art = `<circle cx="171" cy="44" r="33" fill="${b}"/>` +
        path('M0 0H210V6H0Z', d.ink) +
        path('M0 188L210 138V297H0Z', a) +
        path('M0 214L210 164V171L0 221Z', b) +
        path('M150 250H196V256H150Z', d.ink);
      break;
    case 'swiss':
      art = Array.from({length: 9}, (_, i) => `<path d="M${i * 26} 0V297" stroke="${b}" stroke-width=".3"/>`).join('') +
        path('M18 18H40V40H18Z', a) +
        path('M18 56H210V56.8H18Z', d.ink) +
        path('M18 266H192V268.5H18Z', d.ink) +
        path('M18 274H70V277H18Z', a);
      break;
  }
  return svg(210, 297, art);
}

export function typstSvg(source: string, size: string) {
  return `image(bytes(${JSON.stringify(source)}), width: ${size}, height: ${size}, fit: "contain")`;
}
