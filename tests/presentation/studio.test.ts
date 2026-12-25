import {expect,test} from 'bun:test';
import {detectKind,parseBrief,planDeck} from '../../src/presentation/createProject';
import {appendSections,proposeSelection} from '../../src/presentation/studio';
import {applyCommand,travelHistory} from '../../src/presentation/deck';
import {inferSource} from '../../src/presentation/inputs';

test('Arabic PowerPoint requests reach the editor, questions stay in chat',()=>{
  expect(detectKind('عايز اعمل تصميم باور بوينت لتقرير مبيعات مع صور و رسومات')).toBe('presentation');
  expect(detectKind('كيف أفتح PowerPoint؟')).toBeUndefined();
  expect(parseBrief('اعمل عرض عن السيارات من ٢٠ سلايد','presentation','ar').count).toBe(20);
});
test('a saved outline can resume with no spreadsheet',()=>{
  let deck=planDeck(parseBrief('اعمل عرض عن التعليم من ٥٠ شريحة','presentation','ar'),'',undefined,true);
  for(let i=1;i<50;i+=5){
    deck=appendSections(JSON.parse(JSON.stringify(deck)),Array.from({length:Math.min(5,50-i)},(_,n)=>({title:'Topic '+(i+n),body:'A section'})));
  }
  expect(deck.slides.length).toBe(50);expect(deck.task).toBeUndefined();
  expect(new Set(deck.slides.map(s=>s.id)).size).toBe(50);
});
test('selected edit preserves siblings, rejects stale proposals and supports undo',()=>{
  const deck=planDeck(parseBrief('1 slide','presentation','en'),'',undefined,false);
  const slide=deck.slides[0],id=slide.elements[0].id;
  const patch={changes:[{id,text:'Replacement'}]};
  expect(()=>proposeSelection(deck,slide,[],patch)).toThrow();
  const proposal=proposeSelection(deck,slide,[id],patch);
  const after=applyCommand(deck,proposal).deck;
  expect(after.slides[0].elements.slice(1)).toEqual(slide.elements.slice(1));
  expect(()=>applyCommand(after,{...proposal,operationId:'late'})).toThrow('Revision conflict');
  expect(travelHistory(after,'undo').slides).toEqual(deck.slides);
});
test('ambiguous sheets require a decision',()=>{
 const book={name:'Sales',fingerprint:'id',original:'',sheets:[{name:'Data',rows:[['month','sales','cost'],['Jan',10,20],['Feb',11,12]]}]};
 expect(()=>inferSource(book)).toThrow('Advanced');
});
