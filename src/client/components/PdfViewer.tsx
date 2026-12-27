import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, FileWarning, Minus, Plus } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfViewerProps {
  src: string;
  title: string;
}

export default function PdfViewer({ src, title }: PdfViewerProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState(1);
  const [fitTick, setFitTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setPdf(null);
    setLoading(true);
    setError('');
    setNumPages(0);
    setPage(1);
    setPageInput('1');
    setZoom(1);

    const task = pdfjsLib.getDocument({ url: src });
    task.promise
      .then((doc) => {
        if (cancelled) {
          doc.destroy().catch(() => undefined);
          return;
        }
        setPdf(doc);
        setNumPages(doc.numPages);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('PDF load failed', err);
        setError('这份 PDF 暂时无法预览，可能文件已损坏或不是有效的 PDF。');
        setLoading(false);
      });

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      task.destroy().catch(() => undefined);
    };
  }, [src]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setFitTick((tick) => tick + 1));
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    setPageInput(String(page));
  }, [page]);

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    const targetPage = Math.min(Math.max(1, page), numPages || 1);
    setRendering(true);

    const run = async () => {
      try {
        renderTaskRef.current?.cancel();
        const pdfPage = await pdf.getPage(targetPage);
        if (cancelled) return;
        const scroller = scrollerRef.current;
        const canvas = canvasRef.current;
        if (!scroller || !canvas) return;
        const baseViewport = pdfPage.getViewport({ scale: 1 });
        const availableWidth = Math.max(180, scroller.clientWidth - 28);
        const fitScale = availableWidth / baseViewport.width;
        const viewport = pdfPage.getViewport({ scale: fitScale * zoom });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(viewport.width * ratio));
        canvas.height = Math.max(1, Math.floor(viewport.height * ratio));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const task = pdfPage.render({
          canvasContext: ctx,
          viewport,
          transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined,
        });
        renderTaskRef.current = task;
        await task.promise;
        if (!cancelled) setRendering(false);
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException' && !cancelled) {
          console.error('PDF render failed', err);
          setRendering(false);
          setError('这一页渲染失败了，试试切换页码或重新选择资料。');
        }
      }
    };
    run();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
    };
  }, [pdf, page, zoom, fitTick, numPages]);

  const commitPageInput = useCallback(() => {
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) {
      const next = Math.min(Math.max(1, parsed), numPages || 1);
      setPage(next);
      setPageInput(String(next));
    } else {
      setPageInput(String(page));
    }
  }, [pageInput, page, numPages]);

  if (error) {
    return (
      <div className="doc-state doc-state--error">
        <FileWarning size={26} aria-hidden="true" />
        <p>{error}</p>
        <a href={src} target="_blank" rel="noreferrer" className="text-link">
          在新窗口尝试打开
        </a>
      </div>
    );
  }

  return (
    <div className="pdf-viewer">
      <div className="pdf-scroll" ref={scrollerRef}>
        {loading && (
          <div className="doc-state doc-state--overlay">
            <span className="spinner" aria-hidden="true" />
            <p>正在加载 PDF…</p>
          </div>
        )}
        <canvas
          ref={canvasRef}
          className={`pdf-canvas ${rendering ? 'is-rendering' : ''}`}
          aria-label={`${title} 第 ${page} 页`}
        />
      </div>
      <div className="pdf-toolbar" role="toolbar" aria-label="PDF 翻页与缩放">
        <button
          type="button"
          className="icon-btn"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page <= 1 || loading}
          aria-label="上一页"
          title="上一页"
        >
          <ChevronLeft size={16} />
        </button>
        <label className="pdf-pagebox">
          <input
            value={pageInput}
            onChange={(event) => setPageInput(event.target.value.replace(/[^\d]/g, ''))}
            onBlur={commitPageInput}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur();
              }
            }}
            inputMode="numeric"
            aria-label="当前页码"
          />
          <span>/ {numPages || '–'}</span>
        </label>
        <span className="pdf-toolbar__sep" aria-hidden="true" />
        <button
          type="button"
          className="icon-btn"
          onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.15) * 100) / 100))}
          disabled={loading}
          aria-label="缩小"
          title="缩小"
        >
          <Minus size={16} />
        </button>
        <span className="pdf-zoomlabel">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setZoom((z) => Math.min(2.6, Math.round((z + 0.15) * 100) / 100))}
          disabled={loading}
          aria-label="放大"
          title="放大"
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          className="pdf-fitbtn"
          onClick={() => setZoom(1)}
          disabled={loading || zoom === 1}
          title="恢复为适应分屏宽度"
        >
          适应宽度
        </button>
        <span className="pdf-toolbar__sep" aria-hidden="true" />
        <button
          type="button"
          className="icon-btn"
          onClick={() => setPage((p) => Math.min(numPages, p + 1))}
          disabled={page >= numPages || loading}
          aria-label="下一页"
          title="下一页"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
