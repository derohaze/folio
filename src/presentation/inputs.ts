import {checkWorkbookArchive,importSourceFile,makeSource, type ImportedWorkbook} from './source';
import type {DeckSource} from './deck';

export const studioAccept='.txt,.md,.markdown,.csv,.xlsx,.docx,.pptx,.pdf,image/png,image/jpeg,image/webp';
export function inferSource(book:ImportedWorkbook){
  const candidates:DeckSource[]=[];
  for(const sheet of book.sheets){
    if(sheet.rows.length>110)continue;
    const end=sheet.rows.length;
    for(let first=1;first<=Math.min(10,end-1);first++){
      const row=sheet.rows[first-1];
      if(!row) continue;
      const numeric=(v:unknown)=>typeof v==='number'||(book.originalFormat && typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v)));
      const labels=row.flatMap((v,i)=>typeof v==='string'&&v.trim()&&!numeric(v)?[i]:[]);
      const columns=row.flatMap((v,i)=>numeric(v)?[i]:[]);
      if(!labels.length&&columns.length===2)labels.push(columns.shift()!);
      if(!labels.length||!columns.length)continue;
      if(labels.length>1||columns.length>1) throw Error('Choose columns in Advanced options');
      try {candidates.push(makeSource(book,sheet.name,labels[0]+1,columns[0]+1,first,end,''));}catch{throw Error('Choose columns in Advanced options');}
      break;
    }
  }
  if(candidates.length!==1)throw Error('Choose columns in Advanced options');
  return candidates[0];
}
export async function demoSource(ar:boolean){
  const csv=ar?'الفترة,الإيرادات\nيناير,1420\nفبراير,1580\nمارس,1820\nأبريل,1690\nمايو,1910\nيونيو,2080':'Month,Revenue\nJanuary,1420\nFebruary,1580\nMarch,1820\nApril,1690\nMay,1910\nJune,2080';
  return inferSource(await importSourceFile(new File([csv],ar?'بيانات تجريبية.csv':'Sample data.csv')));
}
async function officeText(file:File){
  const bytes=new Uint8Array(await file.arrayBuffer());checkWorkbookArchive(bytes);
  const {default:Zip}=await import('jszip');
  const zip=await Zip.loadAsync(bytes), doc=/\.docx$/i.test(file.name);
  const names=Object.keys(zip.files).filter(n=>doc?n==='word/document.xml':/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  if(!names.length||names.length>100)throw Error('Unsupported file');
  const pages:string[]=[];
  for(const name of names){
    const xml=await zip.file(name)!.async('string');
    if(xml.length>5000000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Unsupported file');
    const tree=new DOMParser().parseFromString(xml,'application/xml');
    if(tree.querySelector('parsererror')) throw Error('Unsupported file');
    const paragraphs=Array.from(tree.getElementsByTagNameNS('*','p'),p=>Array.from(p.getElementsByTagNameNS('*','t'),t=>t.textContent).join('')).filter(Boolean);
    pages.push(paragraphs.join(doc?'\n':' · '));
  }
  return pages.join('\n');
}
async function pdfText(file:File){
  const {getDocument,GlobalWorkerOptions}=await import('pdfjs-dist');
  GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const task=getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});
  try{
    const pdf=await task.promise;
    if(pdf.numPages>100)throw Error('Unsupported file');
    const pages:string[]=[];
    for(let i=1;i<=pdf.numPages;i++){
      const page=await pdf.getPage(i), content=await page.getTextContent();
      const text=content.items.map(it=>'str' in it?it.str:'').join(' ').trim();
      if(!text)throw Error('Scanned page needs OCR');
      pages.push(text);
    }
    return pages.join('\n');
  }finally{await task.destroy();}
}
export async function inspectFiles(files:File[]){
  if(files.length>6||files.some(f=>f.size>4000000))throw Error('Up to 6 files, 4 MB each');
  let source:DeckSource|undefined;
  const extracts:string[]=[];
  for(const file of files){
    if(/\.(xlsx|csv)$/i.test(file.name)){
      if(source)throw Error('Use one table per presentation');
      source=inferSource(await importSourceFile(file));continue;
    }
    const text=/\.(md|txt|markdown)$/i.test(file.name)?await file.text():/\.(docx|pptx)$/i.test(file.name)?await officeText(file):/\.pdf$/i.test(file.name)?await pdfText(file):'';
    if(!text.trim())throw Error('Unsupported file');
    extracts.push(text);
  }
  return {source,context:extracts.join('\n')};
}
