import {afterEach, expect, test} from 'bun:test';
import {runNous} from '../../src/chat/nousClient';
import {isPresentationRequest, requestedSlideCount} from '../../src/presentation/generate';
import {presentationFormats, presentationSourceAccept} from '../../src/workspace/formatCapabilities';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const messages = [{role:'user' as const, content:'Change the selected chart'}];
const toolStream = (args: string) => 'data: ' + JSON.stringify({choices:[{delta:{tool_calls:[
  {index:0,id:'call-1',function:{name:'propose_chart_edit',arguments:args}}
]},finish_reason:'tool_calls'}]}) + '\n\n';

test('routes presentation requests and reads Arabic counts', () => {
  expect(isPresentationRequest('اعمل عرض من ٣٠ شريحة')).toBe(true);
  expect(isPresentationRequest('Create a PowerPoint presentation')).toBe(true);
  expect(isPresentationRequest('عرض سعر المنتج')).toBe(false);
  expect(requestedSlideCount('اعمل عرضًا من ٣٠ شريحة')).toBe(30);
});

test('advertises only supported source formats', () => {
  expect(presentationSourceAccept).toBe('.xlsx,.csv,.txt');
  expect(presentationFormats.filter(f => f.conservativeEdit)).toHaveLength(0);
  expect(presentationFormats.find(f => f.format === 'PPTX')?.output).toBe('new');
});

test('accepts one validated proposal without another provider request', async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++; return new Response(toolStream('{"chartType":"column","pointId":"r5","fill":"#16A34A"}'));
  }) as typeof fetch;
  const result = await runNous(messages,new AbortController().signal,() => {},{
    deckTools:true,executeTool:(name,args) => {
      if (name !== 'propose_chart_edit' || !args || typeof args !== 'object') throw Error();
      return {status:'awaiting_user_approval'};
    }
  });
  expect(calls).toBe(1); expect(result.tools).toEqual(['propose_chart_edit']);
});

test('rejects invalid tool JSON and does not retry failed paid requests', async () => {
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return new Response(toolStream('{bad')); }) as typeof fetch;
  const options = {deckTools:true as const,executeTool:() => ({status:'ok'})};
  await expect(runNous(messages,new AbortController().signal,() => {},options)).rejects.toThrow('no valid chart proposal');
  expect(calls).toBe(1);
  calls = 0;
  globalThis.fetch = (async () => { calls++; return new Response(null,{status:429}); }) as typeof fetch;
  await expect(runNous(messages,new AbortController().signal,() => {},options)).rejects.toThrow('429');
  expect(calls).toBe(1);
});
