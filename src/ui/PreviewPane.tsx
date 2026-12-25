import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Expand, Panel, Left, Right, Refresh, X, ZoomIn, ZoomOut } from './icons';
import { useI18n } from '../i18n';
import { SelectField } from './SelectField';
import { templateCatalog, templateDesign, type TemplateId } from '../templates/templateCatalog';

GlobalWorkerOptions.workerSrc = workerUrl;
const ignoreCleanupError = () => {};

function PdfPage({ doc, number, width, active, scrollRoot, register }: {
  doc: PDFDocumentProxy; number: number; width: number; active: boolean;
  scrollRoot: React.RefObject<HTMLDivElement | null>;
  register: (number: number, node: HTMLDivElement | null) => void;
}) {
  const { t } = useI18n();
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [ratio, setRatio] = useState(297 / 210);
  const [painted, setPainted] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const node = frame.current, root = scrollRoot.current;
    if (!node || !root) return;
    if (!('IntersectionObserver' in window)) { setNear(true); return; }
    const observer = new IntersectionObserver(entries => setNear(entries[0].isIntersecting),
      {root, rootMargin: '850px 0px'});
    observer.observe(node);
    return () => observer.disconnect();
  }, [scrollRoot]);
  useEffect(() => {
    if (!active) return;
    if (!near) {
      if (canvas.current) { canvas.current.width = 0; canvas.current.height = 0; }
      setPainted(false);
      return;
    }
    let live = true;
    let render: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | undefined;
    // Wait for resizing to settle before starting a new render.
    const timer = setTimeout(() => {
      void doc.getPage(number).then(async pdfPage => {
        if (!live) return;
        const base = pdfPage.getViewport({scale: 1});
        setRatio(base.height / base.width);
        const viewport = pdfPage.getViewport({scale: width / base.width});
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2,
          Math.sqrt(12_000_000 / (viewport.width * viewport.height)));
        const buffer = document.createElement('canvas');
        buffer.width = Math.max(1, Math.ceil(viewport.width * pixelRatio));
        buffer.height = Math.max(1, Math.ceil(viewport.height * pixelRatio));
        const ctx = buffer.getContext('2d');
        if (!ctx) throw Error('Canvas unavailable');
        render = pdfPage.render({canvasContext: ctx, viewport,
          transform: [pixelRatio, 0, 0, pixelRatio, 0, 0]});
        await render.promise;
        if (!live || !canvas.current) return;
        // Keep the previous image visible until the replacement is complete.
        const target = canvas.current;
        target.width = buffer.width; target.height = buffer.height;
        const targetContext = target.getContext('2d');
        if (!targetContext) throw Error('Canvas unavailable');
        targetContext.drawImage(buffer, 0, 0);
        setPainted(true); setError('');
      }).catch(e => {
        if (live && e?.name !== 'RenderingCancelledException') setError(String(e));
      });
    }, 160);
    return () => { live = false; clearTimeout(timer); render?.cancel(); };
  }, [doc, number, width, near, retry, active]);
  return <div ref={node => { frame.current = node; register(number, node); }}
    className="pdf-page" data-pdf-page={number}
    style={{width, height: Math.round(width * ratio)}} aria-label={t('Page') + ' ' + number}>
    <canvas ref={canvas} className={painted ? 'painted' : ''} aria-hidden="true"/>
    {!painted && !error && <span className="pdf-page-placeholder">{number}</span>}
    {error && <div className="pdf-page-error" role="alert">{t('Preview unavailable')}
      <button onClick={() => { setError(''); setRetry(n => n + 1); }}>{t('Retry')}</button></div>}
  </div>;
}

export function PreviewPane({ data, loading, error, active, expanded, hasCover, rtl, onToggleExpanded, onClose, onRefresh, standalone = false, pageThumbnails, template, onTemplateChange, onEdit }: {
  data: Uint8Array | null; loading: boolean; error: string; active: boolean;
  expanded: boolean; hasCover: boolean; rtl: boolean; onToggleExpanded: () => void; onClose: () => void; onRefresh: () => void;
  standalone?: boolean; onEdit?: () => void;
  pageThumbnails?: string[];
  template?: TemplateId; onTemplateChange?: (template: TemplateId) => void;
}) {
  const { t, dir } = useI18n();
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [fitWidth, setFitWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const scroll = useRef<HTMLDivElement>(null);
  const pages = useRef<Array<HTMLDivElement | null>>([]);
  const scrollFrame = useRef(0);
  const zoomAnchor = useRef<{number: number; x: number; y: number; right: boolean} | null>(null);
  const resizeAnchor = useRef<{number: number; fraction: number} | null>(null);
  const positioned = useRef(false);
  const drag = useRef<{id: number; x: number; y: number; left: number; top: number} | null>(null);

  useEffect(() => {
    if (!data) {
      setDoc(null); setPdfError(''); setPage(1); positioned.current = false;
      if (scroll.current) scroll.current.scrollTo({top: 0, left: 0});
      return;
    }
    let live = true, accepted = false;
    const task = getDocument({data: data.slice()});
    setPdfError('');
    task.promise.then(pdf => {
      if (!live) return;
      accepted = true;
      setDoc(pdf); setPage(p => Math.min(p, pdf.numPages));
    }).catch(e => { if (live) setPdfError(String(e)); });
    return () => {
      live = false;
      if (!accepted) void task.destroy().catch(ignoreCleanupError);
    };
  }, [data]);
  useEffect(() => () => {
    if (doc) void doc.destroy().catch(ignoreCleanupError);
  }, [doc]);
  useEffect(() => {
    const root = scroll.current;
    if (!root || !active) return;
    let timer: ReturnType<typeof setTimeout>;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      // The pane animates when opened or closed. Resize after it settles so
      // intermediate widths do not collapse the pages and reset scrolling.
      timer = setTimeout(() => {
        const availableWidth = root.clientWidth - 28;
        const value = Math.min(1100, Math.floor(standalone
          ? Math.min(availableWidth, (root.clientHeight - 28) * 210 / 297)
          : availableWidth));
        if (value <= 30 || value === fitWidth) return;
        const top = root.getBoundingClientRect().top;
        for (let n = 1; n < pages.current.length; n++) {
          const node = pages.current[n];
          if (!node) continue;
          const rect = node.getBoundingClientRect();
          if (rect.bottom > top) {
            resizeAnchor.current = {number: n, fraction: (top - rect.top) / rect.height};
            break;
          }
        }
        setFitWidth(value);
      }, 150);
    });
    observer.observe(root);
    return () => { observer.disconnect(); clearTimeout(timer); };
  }, [active, fitWidth, standalone]);
  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);

  function register(number: number, node: HTMLDivElement | null) {
    pages.current[number] = node;
  }
  function pageTop(number: number) {
    const root = scroll.current, node = pages.current[number];
    if (!root || !node) return 0;
    return node.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop - 14;
  }
  function go(number: number, smooth = true) {
    const next = Math.max(1, Math.min(doc?.numPages || 1, number));
    const root = scroll.current;
    if (!root) return;
    setPage(next);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.scrollTo({top: pageTop(next), behavior: smooth && !reduced ? 'smooth' : 'auto'});
  }
  function onScroll() {
    if (scrollFrame.current) return;
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = 0;
      const root = scroll.current;
      if (!root || !doc) return;
      const threshold = root.getBoundingClientRect().top + Math.min(110, root.clientHeight * .25);
      let low = 1, high = doc.numPages, found = 1;
      while (low <= high) {
        const middle = (low + high) >> 1;
        const node = pages.current[middle];
        if (node && node.getBoundingClientRect().top <= threshold) { found = middle; low = middle + 1; }
        else high = middle - 1;
      }
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 2 && root.scrollHeight > root.clientHeight + 2) found = doc.numPages;
      setPage(found);
    });
  }
  function changeZoom(value: number) {
    if (value === zoom) return;
    const root = scroll.current;
    if (root && doc) {
      const bounds = root.getBoundingClientRect();
      const centerX = bounds.left + root.clientWidth / 2;
      const centerY = bounds.top + root.clientHeight / 2;
      let number = page;
      for (let n = Math.max(1, page - 1); n <= Math.min(doc.numPages, page + 2); n++) {
        const rect = pages.current[n]?.getBoundingClientRect();
        if (rect && rect.top <= centerY && rect.bottom >= centerY) { number = n; break; }
      }
      const rect = pages.current[number]?.getBoundingClientRect();
      if (rect) zoomAnchor.current = {
        number, x: (centerX - rect.left) / rect.width, y: (centerY - rect.top) / rect.height,
        right: rtl && root.scrollLeft + root.clientWidth >= root.scrollWidth - 2
      };
    }
    setZoom(value);
  }
  useLayoutEffect(() => {
    const anchor = zoomAnchor.current, root = scroll.current;
    if (!anchor || !root) return;
    zoomAnchor.current = null;
    const node = pages.current[anchor.number];
    if (!node) return;
    const rect = node.getBoundingClientRect(), bounds = root.getBoundingClientRect();
    root.scrollLeft += rect.left - bounds.left + anchor.x * rect.width - root.clientWidth / 2;
    if (anchor.right) root.scrollLeft = root.scrollWidth - root.clientWidth;
    root.scrollTop += rect.top - bounds.top + anchor.y * rect.height - root.clientHeight / 2;
  }, [zoom]);
  useLayoutEffect(() => {
    const root = scroll.current;
    if (!root || !active || !doc || !fitWidth || positioned.current) return;
    root.scrollLeft = rtl ? root.scrollWidth - root.clientWidth : 0;
    positioned.current = true;
  }, [active, doc, fitWidth, rtl]);
  useLayoutEffect(() => {
    const anchor = resizeAnchor.current, root = scroll.current;
    if (!anchor || !root) return;
    resizeAnchor.current = null;
    const node = pages.current[anchor.number];
    if (!node) return;
    const rect = node.getBoundingClientRect();
    root.scrollTop += rect.top - root.getBoundingClientRect().top + anchor.fraction * rect.height;
  }, [fitWidth]);

  function startPan(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'touch' || e.button !== 0 || (e.target as Element).closest('button, a, input')) return;
    const root = e.currentTarget;
    if (root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1) return;
    const bounds = root.getBoundingClientRect();
    if (e.clientX >= bounds.left + root.clientWidth || e.clientY >= bounds.top + root.clientHeight) return;
    e.preventDefault();
    root.focus({preventScroll: true});
    root.setPointerCapture(e.pointerId);
    drag.current = {id: e.pointerId, x: e.clientX, y: e.clientY, left: root.scrollLeft, top: root.scrollTop};
    setDragging(true);
  }
  function movePan(e: React.PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== e.pointerId) return;
    e.currentTarget.scrollLeft = start.left - (e.clientX - start.x);
    e.currentTarget.scrollTop = start.top - (e.clientY - start.y);
  }
  function endPan(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    drag.current = null; setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }
  const width = Math.max(60, Math.round(fitWidth * zoom));
  return <div className="preview-inner">
    {!standalone && <div className="preview-head"><strong>{t('PDF preview')}</strong><div className="preview-actions">
      {onEdit && <button className="preview-layout-toggle" onClick={onEdit} aria-label={t('Edit')}>{t('Edit')}</button>}
      <button className="preview-layout-toggle" onClick={onToggleExpanded}
        aria-label={t(expanded ? 'Show beside editor' : 'Reading view')}>
        {expanded ? <Panel/> : <Expand/>}<span>{t(expanded ? 'Show beside editor' : 'Reading view')}</span>
      </button>
      <button className="icon-btn" data-tip={t('Refresh preview')} aria-label={t('Refresh preview')} onClick={onRefresh}><Refresh/></button>
      <button className="icon-btn" data-tip={t('Close preview')} aria-label={t('Close preview')} onClick={onClose}><X/></button>
    </div></div>}
    {onTemplateChange && <div className="preview-template" dir={dir}>
      <span>{t('Template')}</span>
      <SelectField compact value={templateDesign(template).id} ariaLabel={t('Template')}
        options={templateCatalog.map(({id, label}) => ({value: id, label: t(label)}))}
        onChange={value => onTemplateChange(value as TemplateId)}/>
    </div>}
    <div className="preview-tools" dir="ltr">
      <button className="icon-btn" aria-label={t('Previous page')} disabled={!doc || page <= 1} onClick={() => go(page - 1)}><Left/></button>
      <span className="page-number" aria-live="off">{page} / {doc?.numPages || '–'}</span>
      <button className="icon-btn" aria-label={t('Next page')} disabled={!doc || page >= doc.numPages} onClick={() => go(page + 1)}><Right/></button>
      <span className="divider"/>
      {hasCover && doc && doc.numPages > 1 && page === 1 && <>
        <button className="preview-content-link" onClick={() => go(2)}>{t('Go to content')}</button><span className="divider"/>
      </>}
      <button className="icon-btn" aria-label={t('Zoom out')} data-tip={t('Zoom out')} disabled={zoom <= .75} onClick={() => changeZoom(Math.max(.75, zoom - .25))}><ZoomOut/></button>
      <span className="zoom-value">{Math.round(zoom * 100)}%</span>
      <button className="icon-btn" aria-label={t('Zoom in')} data-tip={t('Zoom in')} disabled={zoom >= 3} onClick={() => changeZoom(Math.min(3, zoom + .25))}><ZoomIn/></button>
      <button className="preview-fit" onClick={() => changeZoom(1)}>{t(standalone ? 'Fit page' : 'Fit width')}</button>
      <span className="preview-pan-hint" dir="auto">{t('Drag to pan')}</span>
    </div>
    <div className="preview-stage" dir="ltr">
    {pageThumbnails && <nav className="preview-page-rail" aria-label={t('Pages')}>
      {pageThumbnails.map((src, index) => <button key={src} className={page === index + 1 ? 'selected' : ''}
        aria-label={t('Page') + ' ' + (index + 1)} aria-current={page === index + 1 ? 'page' : undefined}
        disabled={!doc} onClick={() => go(index + 1, false)}>
        <img src={src} alt=""/><span>{index + 1}</span>
      </button>)}
    </nav>}
    <div className={'preview-scroll ' + (dragging ? 'dragging' : '')} ref={scroll} onScroll={onScroll} dir="ltr"
      tabIndex={0} role="region" aria-label={t('PDF preview') + ' · ' + t('Drag to pan')}
      onPointerDown={startPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan}
      onLostPointerCapture={() => { drag.current = null; setDragging(false); }}>
      {(error || pdfError) && <div className="preview-error" role="alert">{t('Preview unavailable')}<small>{error || pdfError}</small></div>}
      {doc && fitWidth > 0 ? <div className="preview-pages">
        {Array.from({length: doc.numPages}, (_, i) => <PdfPage key={i + 1} doc={doc} number={i + 1}
          width={width} active={active} scrollRoot={scroll} register={register}/>)}
      </div> : !(error || pdfError) && <div className="preview-message" role="status">{t(standalone ? 'Loading preview…' : 'Rendering PDF…')}</div>}
      {loading && doc && active && <div className="preview-updating" role="status">{t('Rendering PDF…')}</div>}
    </div>
    </div>
  </div>;
}
