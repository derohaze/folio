import { invoke, isTauri } from '@tauri-apps/api/core';
import { logoBytes, typstSource, type DocumentProject, type TypstAsset } from './report';

export async function renderPdf(project: DocumentProject): Promise<Uint8Array> {
  const logo = await logoBytes(project);
  const images: TypstAsset[] = [];
  const source = typstSource(project, !!logo, images);
  return renderTypst(source, logo, images);
}

export async function renderTypst(source: string, logo: number[] | null = null, images: TypstAsset[] = []): Promise<Uint8Array> {
  if (isTauri()) return new Uint8Array(await invoke<number[]>('render_pdf', { source, logo, images }));
  const response = await fetch('/api/render', {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({source, logo, images}),
  });
  if (!response.ok) throw Error(await response.text());
  return new Uint8Array(await response.arrayBuffer());
}
