export type NousChunk = {
  content?: string | null;
  reasoning_content?: string | null;
  reasoning?: string | null;
  tool_calls?: {index: number; id?: string; function?: {name?: string; arguments?: string}}[] | null;
  finish_reason?: string | null;
};

// OpenAI-compatible providers sometimes close after a finish_reason without [DONE].
export class NousStreamDecoder {
  private buffer = '';
  private finished = false;
  private done = false;
  constructor(private onChunk: (chunk: NousChunk) => void) {}
  get complete() { return this.done || this.finished; }

  push(text: string) {
    this.buffer += text;
    if (this.buffer.length > 2_000_000) throw Error('Nous stream event is too large');
    let end: number;
    while ((end = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.slice(0, end).replace(/\r$/, '');
      this.buffer = this.buffer.slice(end + 1);
      this.line(line);
    }
  }

  private line(line: string) {
    if (!line.startsWith('data:') || this.done) return;
    const data = line.slice(5).trim();
    if (data === '[DONE]') { this.done = true; return; }
    if (!data) return;
    const event = JSON.parse(data);
    if (event.error) throw Error('Nous returned a stream error');
    const choice = event.choices?.[0];
    if (!choice) return;
    if (typeof choice.finish_reason === 'string' && choice.finish_reason) this.finished = true;
    this.onChunk({...choice.delta, finish_reason:choice.finish_reason});
  }

  finish() {
    if (this.complete) return;
    if (this.buffer) { this.line(this.buffer.replace(/\r$/, '')); this.buffer = ''; }
    if (!this.done && !this.finished) throw Error('Nous stream ended before completion');
  }
}
