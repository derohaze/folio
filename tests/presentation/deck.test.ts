import {describe, expect, test} from 'bun:test';
import {applyCommand, chartRows, elementText, nextBatch, pauseGeneration, refreshSource, sourceOf, travelHistory,
  type Command, type Deck, type DeckSource} from '../../src/presentation/deck';
import {createDeck, requestedSlideCount} from '../../src/presentation/generate';
import {chartProposal, localChartProposal} from '../../src/presentation/agent';
import {buildSourceCopy, checkWorkbookArchive, editSourceValues, importSourceFile, importWorkbook, makeSource, parseDelimited} from '../../src/presentation/source';
import {buildPptx, deckTypst} from '../../src/presentation/export';
import {reviewDeck} from '../../src/presentation/review';
import {snapBox} from '../../src/presentation/alignment';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';

function source(values = [100,120,90,150]): DeckSource {
  return {fileId:'file',fingerprint:'v1',name:'Sales.xlsx',sheet:'Sales',labelColumn:1,valueColumn:2,
    firstRow:2,lastRow:values.length+1,unit:'',rounding:2,original:'AA==',
    rows:values.map((value,i) => ({id:'r'+(i+2),row:i+2,label:'Q'+(i+1),value}))};
}
function complete(count = 12, values?: number[]) {
  let deck = createDeck(source(values),{title:'تقرير المبيعات',language:'ar',count});
  while (deck.generation) deck = nextBatch(deck);
  return deck;
}
function chart(deck: Deck) {
  const slide = deck.slides.find(s => s.elements.some(e => e.type === 'chart'))!;
  const element = slide.elements.find(e => e.type === 'chart')!;
  if (element.type !== 'chart') throw Error();
  return {slide,element};
}
describe('presentation workspace', () => {
  test('snaps moving elements to nearby edges and centers within the slide', () => {
    const result = snapBox({x:2.04,y:3.1,w:2,h:1},[{x:2,y:2,w:1,h:1}]);
    expect(result.box.x).toBe(2);
    expect(result.guideX).toBe(2);
    expect(result.box.y).toBe(3.1);
    expect(result.guideY).toBeNull();
  });
  test('computes linked totals and growth and preserves point styling across refresh and history', () => {
    let deck = complete();
    expect(deck.slides).toHaveLength(12);
    const {slide,element} = chart(deck);
    const command = localChartProposal(deck,slide.id,element.id,'Change to columns and make Q4 green');
    deck = applyCommand(deck,command).deck;
    const changed = deck.slides.find(s => s.id === slide.id)!.elements.find(e => e.id === element.id)!;
    if (changed.type !== 'chart') throw Error();
    expect(changed.chartType).toBe('column');
    expect(changed.pointColors.r5).toBe('#16A34A');
    expect(chartRows(deck,changed).map(r => r.value)).toEqual([100,120,90,150]);
    const bound = () => deck.slides.flatMap(s => s.elements).filter(e => e.type === 'text' && e.binding);
    const values = () => bound().map(e => e.type === 'text' ? elementText(deck,e) : '');
    expect(values()).toContain('460');
    expect(values()).toContain('66.67%');
    const updated = {...source([100,120,90,180]),fingerprint:'v2'};
    deck = refreshSource(deck,updated);
    expect(values()).toContain('490'); expect(values()).toContain('100.00%');
    const refreshed = deck.slides.find(s => s.id === slide.id)!.elements.find(e => e.id === element.id)!;
    if (refreshed.type !== 'chart') throw Error();
    expect(refreshed.pointColors.r5).toBe('#16A34A');
    deck = travelHistory(JSON.parse(JSON.stringify(deck)),'undo');
    expect(sourceOf(deck).rows[3].value).toBe(150);
    deck = travelHistory(deck,'redo');
    expect(sourceOf(deck).rows[3].value).toBe(180);
  });
  test('rejects stale, out-of-scope, invalid and locked operations atomically', () => {
    const deck = complete(), {slide,element} = chart(deck);
    const command:Command = {baseRevision:deck.revision,operationId:'one',scope:{slideId:slide.id,elementIds:[element.id]},
      ops:[{type:'chart.setType',id:element.id,value:'column'}]};
    const result = applyCommand(deck,command);
    expect(applyCommand(result.deck,command).changedIds).toEqual([]);
    expect(() => applyCommand(result.deck,{...command,operationId:'two'})).toThrow('Revision conflict');
    expect(() => applyCommand(deck,{...command,ops:[...command.ops,{type:'element.setText',id:'other',text:'x'}]})).toThrow('outside selection');
    expect(chart(deck).element.chartType).toBe('line');
    const locked = applyCommand(deck,{...command,ops:[{type:'element.setLock',id:element.id,locked:true}]}).deck;
    expect(() => applyCommand(locked,{...command,operationId:'three',baseRevision:locked.revision})).toThrow('locked');
    expect(() => chartProposal(deck,slide.id,element.id,{chartType:'column',pointId:'missing',fill:'#00FF00'})).toThrow();
    expect(() => refreshSource(deck,{...source(),fingerprint:'v2',rows:source().rows.reverse()})).toThrow();
  });
  test('plans exact counts and resumes after two batches without duplicate IDs', () => {
    for (const count of [12,20,30,45]) {
      const values = Array.from({length:Math.ceil((count-4)/2)},(_,i) => i+1);
      let deck = createDeck(source(values),{title:'Sales',language:'en',count});
      deck = nextBatch(nextBatch(deck));
      if (deck.generation) {
        deck = pauseGeneration(deck,true);
        expect(nextBatch(deck)).toBe(deck);
        deck = pauseGeneration(JSON.parse(JSON.stringify(deck)),false);
      }
      while (deck.generation) deck = nextBatch(deck);
      expect(deck.slides).toHaveLength(count);
      expect(new Set(deck.slides.map(s => s.id)).size).toBe(count);
      expect(new Set(deck.slides.flatMap(s => s.elements.map(e => e.id))).size).toBe(deck.slides.flatMap(s => s.elements).length);
    }
    expect(requestedSlideCount('اعمل ٣٠ شريحة')).toBe(30);
    expect(() => createDeck(source(),{title:'Sales',language:'en',count:45})).toThrow('more source rows');
  });
  test('imports literal values and rejects formulas in linked ranges', async () => {
    const wb = new ExcelJS.Workbook(), sheet = wb.addWorksheet('Sales');
    sheet.addRows([['Quarter','Sales'],['Q1',100],['Q2',120],['Q3',90],['Q4',150]]);
    const bytes = await wb.xlsx.writeBuffer();
    const book = await importWorkbook(new File([bytes as BlobPart],'Sales.xlsx'));
    expect(makeSource(book,'Sales',1,2,2,5,'').rows.map(r => r.value)).toEqual([100,120,90,150]);
    sheet.getCell('B5').value = {formula:'1+1',result:2};
    const formula = await importWorkbook(new File([await wb.xlsx.writeBuffer() as BlobPart],'Sales.xlsx'));
    expect(() => makeSource(formula,'Sales',1,2,2,5,'')).toThrow('literal numeric');
    expect(() => checkWorkbookArchive(new Uint8Array([1,2,3]))).toThrow();
    for (const name of ['xl/vbaProject.bin','xl/externalLinks/externalLink1.xml']) {
      const zip = new JSZip(); zip.file(name,'blocked');
      const archive = await zip.generateAsync({type:'uint8array'});
      expect(() => checkWorkbookArchive(archive)).toThrow('unsupported');
    }
  });
  test('preserves formulas outside the linked range in the exported workbook copy', async () => {
    const wb = new ExcelJS.Workbook(), sheet = wb.addWorksheet('Sales');
    sheet.addRows([['Quarter','Sales','Calculation'],['Q1',100],['Q2',150]]);
    sheet.getCell('C2').value = {formula:'B2*2',result:200};
    const book = await importWorkbook(new File([await wb.xlsx.writeBuffer() as BlobPart],'Sales.xlsx'));
    const original = makeSource(book,'Sales',1,2,2,3,'');
    const edited = await editSourceValues(original,{r3:'180'});
    const copy = new ExcelJS.Workbook();
    await copy.xlsx.load(await (await buildSourceCopy(edited)).arrayBuffer());
    expect(copy.getWorksheet('Sales')!.getCell('B3').value).toBe(180);
    expect(copy.getWorksheet('Sales')!.getCell('C2').value).toEqual({formula:'B2*2',result:200});
    expect(original.rows[1].value).toBe(150);
  });
  test('imports delimited sources and exports a revised copy without changing the original', async () => {
    expect(parseDelimited('a,b\r\n"Q,1",100\r\n"Q""2",120',',')).toEqual([['a','b'],['Q,1','100'],['Q"2','120']]);
    expect(() => parseDelimited('a,b\n"unterminated,2',',')).toThrow('Invalid quoted');
    const book = await importSourceFile(new File(['الفترة;المبيعات\nالأول;100\nالثاني;150\n'],'Sales.csv'));
    const original = makeSource(book,'Data',1,2,2,3,'');
    expect(original.rows.map(r => r.value)).toEqual([100,150]);
    const edited = await editSourceValues(original,{r3:'180'});
    expect(edited.fingerprint).not.toBe(original.fingerprint);
    expect(edited.original).toBe(original.original);
    expect(original.rows[1].value).toBe(150);
    await expect(editSourceValues(original,{r3:'=1+1'})).rejects.toThrow('finite number');
    const copy = new ExcelJS.Workbook();
    await copy.xlsx.load(await (await buildSourceCopy(edited)).arrayBuffer());
    expect(copy.getWorksheet('Data')!.getCell('B3').value).toBe(180);
    const tsv = await importSourceFile(new File(['Period\tValue\nQ1\t1\nQ2\t2'],'data.txt'));
    expect(makeSource(tsv,'Data',1,2,2,3,'').rows[1].value).toBe(2);
  });
  test('rejects malformed or expanded tool proposals and ambiguous point requests', () => {
    const deck = complete(), {slide,element} = chart(deck);
    expect(() => chartProposal(deck,slide.id,element.id,{chartType:'column',pointId:'r5',fill:'#16A34A',id:'other'})).toThrow();
    expect(() => chartProposal(deck,slide.id,element.id,'{"chartType":"column"}')).toThrow();
    expect(() => localChartProposal(deck,slide.id,element.id,'make it green')).toThrow('Name one source category');
    const highest = localChartProposal(deck,slide.id,element.id,'Make the highest value green');
    expect(highest.ops[0]).toMatchObject({type:'chart.setPointStyle',categoryId:'r5',fill:'#16A34A'});
    const tied = complete(12,[100,120,150,150]), tiedChart = chart(tied);
    expect(() => localChartProposal(tied,tiedChart.slide.id,tiedChart.element.id,'Make the highest value green')).toThrow('Name one source category');
    expect(chart(deck).element.chartType).toBe('line');
  });
  test('edits slide order and elements with stable IDs and reversible changes', () => {
    let deck = complete();
    const perform = (op: Command['ops'][number], slideId = deck.slides[0].id) => {
      const result = applyCommand(deck,{baseRevision:deck.revision,operationId:crypto.randomUUID(),
        scope:{slideId,elementIds:[op.id]},ops:[op]});
      deck = result.deck; return result;
    };
    const first = deck.slides[0].id;
    const duplicate = perform({type:'slide.duplicate',id:first}).changedIds[0];
    expect(deck.slides).toHaveLength(13);
    expect(deck.slides[1].id).toBe(duplicate);
    expect(deck.slides[1].elements[0].id).not.toBe(deck.slides[0].elements[0].id);
    perform({type:'slide.move',id:duplicate,index:3},duplicate);
    expect(deck.slides[3].id).toBe(duplicate);
    const footer = deck.slides[3].elements.find(e => e.type === 'text' && e.slideNumber)!;
    expect(footer.type === 'text' && elementText(deck,footer)).toEndWith('4');
    const added = perform({type:'slide.addText',id:duplicate,text:'Notes'},duplicate).changedIds[0];
    perform({type:'element.setTextStyle',id:added,size:30,color:'#123456',bold:true},duplicate);
    expect(deck.slides[3].elements.find(e => e.id === added)).toMatchObject({size:30,color:'#123456',bold:true});
    perform({type:'element.delete',id:added},duplicate);
    perform({type:'slide.delete',id:duplicate},duplicate);
    expect(deck.slides).toHaveLength(12);
    deck = travelHistory(deck,'undo');
    expect(deck.slides[3].id).toBe(duplicate);
    expect(() => perform({type:'slide.delete',id:'other'},first)).toThrow('outside selection');
  });
  test('exports native chart data and point colors in a reopenable PPTX', async () => {
    let deck = complete();
    const {slide,element} = chart(deck);
    deck = applyCommand(deck,localChartProposal(deck,slide.id,element.id,'columns Q4 green')).deck;
    const blob = await buildPptx(deck), zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const charts = Object.keys(zip.files).filter(p => /^ppt\/charts\/chart\d+\.xml$/.test(p));
    expect(charts.length).toBeGreaterThan(0);
    const xml = await zip.file(charts[0])!.async('string');
    expect(xml).toContain('16A34A'); expect(xml).toContain('<c:barChart>');
    const embedded = Object.keys(zip.files).find(p => /^ppt\/embeddings\/.*\.xlsx$/.test(p));
    expect(embedded).toBeDefined();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await zip.file(embedded!)!.async('arraybuffer'));
    expect(workbook.worksheets[0].getCell('B5').value).toBe(150);
    expect(Object.keys(zip.files).filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p))).toHaveLength(12);
    expect(deckTypst(deck)).toContain('width: 960pt, height: 540pt');
    expect(reviewDeck(deck)).toEqual([]);
  });
});
