import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import {
  CalendarCheck,
  FolderCog,
  Maximize2,
  MessageSquareText,
  Minimize2,
  PencilLine,
} from 'lucide-react';
import { AppLink, BrandMark } from '../App';
import { useApp } from '../app-context';
import AssistantPanel from '../components/AssistantPanel';
import DocumentPane from '../components/DocumentPane';
import type { DocumentMeta } from '../../shared/types';

const STORAGE_KEY = 'tianan-study-v1';

interface Ratios {
  twoCol: number;
  threeCol: number;
  threeRow: number;
  fourCol: number;
  fourRow: number;
}

interface SavedStudy {
  paneCount: number;
  docIds: (string | null)[];
  assistantOpen: boolean;
  ratios: Ratios;
}

const DEFAULT_RATIOS: Ratios = {
  twoCol: 0.5,
  threeCol: 0.56,
  threeRow: 0.5,
  fourCol: 0.5,
  fourRow: 0.5,
};

const LAYOUT_OPTIONS = [
  { count: 1, label: '单文档' },
  { count: 2, label: '双文档' },
  { count: 3, label: '三文档' },
  { count: 4, label: '四文档' },
] as const;

function clampRatio(value: number): number {
  return Math.min(0.8, Math.max(0.2, value));
}

function readSaved(): SavedStudy | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    const paneCount = Math.min(4, Math.max(1, Number(data.paneCount) || 2));
    const sourceIds = Array.isArray(data.docIds) ? data.docIds : [];
    const docIds = [0, 1, 2, 3].map((index) => {
      const value = sourceIds[index];
      return typeof value === 'string' && value ? value : null;
    });
    const savedRatios = data.ratios && typeof data.ratios === 'object' ? data.ratios : {};
    const ratios = { ...DEFAULT_RATIOS };
    (Object.keys(DEFAULT_RATIOS) as (keyof Ratios)[]).forEach((key) => {
      const value = Number(savedRatios[key]);
      if (Number.isFinite(value)) ratios[key] = clampRatio(value);
    });
    return {
      paneCount,
      docIds,
      assistantOpen: data.assistantOpen !== false,
      ratios,
    };
  } catch {
    return null;
  }
}

function LayoutIcon({ count }: { count: number }) {
  if (count === 1) {
    return (
      <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
        <rect x="3" y="4" width="14" height="12" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  if (count === 2) {
    return (
      <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
        <rect x="2.5" y="4" width="6.5" height="12" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <rect x="11" y="4" width="6.5" height="12" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  if (count === 3) {
    return (
      <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
        <rect x="2.5" y="4" width="7" height="12" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <rect x="11.5" y="4" width="6" height="5.2" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <rect x="11.5" y="10.8" width="6" height="5.2" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
      <rect x="2.5" y="4" width="6.5" height="5.2" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11" y="4" width="6.5" height="5.2" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="2.5" y="10.8" width="6.5" height="5.2" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11" y="10.8" width="6.5" height="5.2" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

interface SplitterProps {
  orientation: 'vertical' | 'horizontal';
  label: string;
  style?: CSSProperties;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
  onDoubleClick: () => void;
}

function Splitter({ orientation, label, style, onPointerDown, onKeyDown, onDoubleClick }: SplitterProps) {
  return (
    <div
      className={`splitter splitter--${orientation}`}
      style={style}
      role="separator"
      aria-label={label}
      aria-orientation={orientation}
      tabIndex={0}
      title="拖动调整分屏大小，双击恢复均分"
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={onDoubleClick}
    >
      <span className="splitter__grip" aria-hidden="true" />
    </div>
  );
}

export default function StudyPage() {
  const { docs, docsLoading, docsError } = useApp();
  const savedRef = useRef<SavedStudy | null>(readSaved());
  const [paneCount, setPaneCount] = useState<number>(savedRef.current?.paneCount ?? 2);
  const [docIds, setDocIds] = useState<(string | null)[]>(
    () => savedRef.current?.docIds ?? [null, null, null, null],
  );
  const [assistantOpen, setAssistantOpen] = useState<boolean>(
    () => savedRef.current?.assistantOpen ?? window.innerWidth >= 1040,
  );
  const [ratios, setRatios] = useState<Ratios>(savedRef.current?.ratios ?? DEFAULT_RATIOS);
  const [hydrated, setHydrated] = useState(false);
  const [openPicker, setOpenPicker] = useState<number | null>(null);
  const [highlightDocId, setHighlightDocId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const nativeFullscreenRef = useRef(false);
  const wantFullscreenRef = useRef(false);
  const highlightTimer = useRef<number | null>(null);

  // First load: validate saved document ids or choose a sensible default pair.
  useEffect(() => {
    if (docsLoading || hydrated) return;
    const saved = savedRef.current;
    let nextIds: (string | null)[];
    let nextCount: number;
    let nextAssistant = window.innerWidth >= 1040;
    if (saved) {
      nextIds = saved.docIds.map((id) => (id && docs.some((doc) => doc.id === id) ? id : null));
      nextCount = saved.paneCount;
      setRatios(saved.ratios);
      nextAssistant = saved.assistantOpen;
    } else {
      const courseware =
        docs.find((doc) => doc.subject === 'math' && doc.type === 'courseware') ||
        docs.find((doc) => doc.type === 'courseware') ||
        docs[0] ||
        null;
      const exercise =
        docs.find((doc) => doc.subject === 'math' && doc.type === 'exercise') ||
        docs.find((doc) => doc.type === 'exercise') ||
        docs.find((doc) => doc.id !== courseware?.id) ||
        null;
      nextIds = [courseware?.id ?? null, exercise?.id ?? null, null, null];
      nextCount = courseware ? 2 : 1;
    }

    // A document clicked from "最近更新" on the home page opens in the first pane.
    let pendingDoc: string | null = null;
    try {
      pendingDoc = localStorage.getItem('tianan-open-doc');
      if (pendingDoc) localStorage.removeItem('tianan-open-doc');
    } catch {
      pendingDoc = null;
    }
    if (pendingDoc && docs.some((doc) => doc.id === pendingDoc)) {
      nextIds = [pendingDoc, nextIds[1] ?? null, nextIds[2] ?? null, nextIds[3] ?? null];
      if (!saved) nextCount = 2;
    }

    setDocIds(nextIds);
    setPaneCount(nextCount);
    setAssistantOpen(nextAssistant);
    setHydrated(true);
  }, [docsLoading, docs, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const payload: SavedStudy = { paneCount, docIds, assistantOpen, ratios };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* storage can be unavailable in private mode; the workspace still works */
    }
  }, [hydrated, paneCount, docIds, assistantOpen, ratios]);

  useEffect(() => {
    return () => {
      if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
      document.body.classList.remove('is-resizing');
    };
  }, []);

  // 全屏模式：优先调用浏览器全屏 API；不支持或被拒绝时退回纯 CSS 全屏（同样隐藏顶栏）。
  const exitFullscreen = useCallback(async () => {
    wantFullscreenRef.current = false;
    setIsFullscreen(false);
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        /* ignore exit failure */
      }
    }
    nativeFullscreenRef.current = false;
  }, []);

  const toggleFullscreen = () => {
    if (isFullscreen) {
      void exitFullscreen();
      return;
    }
    const shell = shellRef.current;
    wantFullscreenRef.current = true;
    setIsFullscreen(true);
    if (shell && !document.fullscreenElement && typeof shell.requestFullscreen === 'function') {
      shell
        .requestFullscreen()
        .then(() => {
          nativeFullscreenRef.current = true;
          // 请求期间用户已经点了退出：立刻把浏览器全屏也退掉。
          if (!wantFullscreenRef.current && document.fullscreenElement) {
            document.exitFullscreen().catch(() => undefined);
          }
        })
        .catch(() => {
          // 浏览器拒绝全屏（如嵌入页面）：保留 CSS 全屏模式。
          nativeFullscreenRef.current = false;
        });
    }
  };

  useEffect(() => {
    const onFullscreenChange = () => {
      if (document.fullscreenElement) {
        nativeFullscreenRef.current = true;
        setIsFullscreen(true);
      } else if (nativeFullscreenRef.current) {
        nativeFullscreenRef.current = false;
        wantFullscreenRef.current = false;
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      void exitFullscreen();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, exitFullscreen]);

  const paneDocs = useMemo<(DocumentMeta | null)[]>(() => {
    const byId = new Map(docs.map((doc) => [doc.id, doc]));
    return [0, 1, 2, 3].map((index) => {
      const id = docIds[index];
      return id ? byId.get(id) ?? null : null;
    });
  }, [docs, docIds]);

  const selectedDocs = useMemo(() => {
    const seen = new Map<string, DocumentMeta>();
    paneDocs.slice(0, paneCount).forEach((doc) => {
      if (doc && !seen.has(doc.id)) seen.set(doc.id, doc);
    });
    return Array.from(seen.values());
  }, [paneDocs, paneCount]);

  const changePaneCount = (count: number) => {
    setPaneCount(count);
    setOpenPicker(null);
  };

  const pickDoc = (index: number, doc: DocumentMeta) => {
    setDocIds((prev) => {
      const next = [...prev];
      next[index] = doc.id;
      return next;
    });
  };

  const clearDoc = (index: number) => {
    setDocIds((prev) => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
  };

  const locateDoc = useCallback((docId: string) => {
    setHighlightDocId(docId);
    if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(() => setHighlightDocId(null), 2600);
  }, []);

  const startDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    key: keyof Ratios,
    axis: 'x' | 'y',
  ) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const grid = gridRef.current;
    if (!grid) return;
    const rect = grid.getBoundingClientRect();
    const startPos = axis === 'x' ? event.clientX : event.clientY;
    const total = axis === 'x' ? rect.width : rect.height;
    if (total <= 0) return;
    event.preventDefault();
    const startRatio = ratios[key];
    document.body.classList.add('is-resizing');
    const onMove = (moveEvent: PointerEvent) => {
      const current = axis === 'x' ? moveEvent.clientX : moveEvent.clientY;
      const delta = current - startPos;
      const next = clampRatio(startRatio + delta / total);
      setRatios((prev) => ({ ...prev, [key]: next }));
    };
    const onUp = () => {
      document.body.classList.remove('is-resizing');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const nudge = (key: keyof Ratios, delta: number) => {
    setRatios((prev) => ({ ...prev, [key]: clampRatio(prev[key] + delta) }));
  };

  const resetRatio = (key: keyof Ratios) => {
    setRatios((prev) => ({ ...prev, [key]: DEFAULT_RATIOS[key] }));
  };

  const gridStyle = useMemo<CSSProperties>(() => {
    if (paneCount === 1) {
      return { gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'minmax(0, 1fr)' };
    }
    if (paneCount === 2) {
      return {
        gridTemplateColumns: `minmax(0, ${ratios.twoCol}fr) 8px minmax(0, ${1 - ratios.twoCol}fr)`,
        gridTemplateRows: 'minmax(0, 1fr)',
      };
    }
    if (paneCount === 3) {
      return {
        gridTemplateColumns: `minmax(0, ${ratios.threeCol}fr) 8px minmax(0, ${1 - ratios.threeCol}fr)`,
        gridTemplateRows: `minmax(0, ${ratios.threeRow}fr) 8px minmax(0, ${1 - ratios.threeRow}fr)`,
      };
    }
    return {
      gridTemplateColumns: `minmax(0, ${ratios.fourCol}fr) 8px minmax(0, ${1 - ratios.fourCol}fr)`,
      gridTemplateRows: `minmax(0, ${ratios.fourRow}fr) 8px minmax(0, ${1 - ratios.fourRow}fr)`,
    };
  }, [paneCount, ratios]);

  const paneStyles = useMemo<CSSProperties[]>(() => {
    if (paneCount === 1) return [{ gridColumn: 1, gridRow: 1 }];
    if (paneCount === 2) {
      return [
        { gridColumn: 1, gridRow: 1 },
        { gridColumn: 3, gridRow: 1 },
      ];
    }
    if (paneCount === 3) {
      return [
        { gridColumn: 1, gridRow: '1 / 4' },
        { gridColumn: 3, gridRow: 1 },
        { gridColumn: 3, gridRow: 3 },
      ];
    }
    return [
      { gridColumn: 1, gridRow: 1 },
      { gridColumn: 3, gridRow: 1 },
      { gridColumn: 1, gridRow: 3 },
      { gridColumn: 3, gridRow: 3 },
    ];
  }, [paneCount]);

  return (
    <div className={`study-shell ${isFullscreen ? 'is-fullscreen' : ''}`} ref={shellRef}>
      <header className="site-header site-header--study">
        <div className="site-header__inner">
          <AppLink to="/" className="site-header__brand" aria-label="题岸首页">
            <BrandMark />
          </AppLink>
          <nav className="site-nav" aria-label="主导航">
            <AppLink to="/" className="site-nav__item">
              <CalendarCheck size={17} strokeWidth={2} aria-hidden="true" />
              今日
            </AppLink>
            <AppLink to="/study" className="site-nav__item is-active">
              <PencilLine size={17} strokeWidth={2} aria-hidden="true" />
              学习区
            </AppLink>
          </nav>
          <div className="study-head-actions">
            <button
              type="button"
              className={`assistant-toggle ${assistantOpen ? 'is-active' : ''}`}
              onClick={() => setAssistantOpen((open) => !open)}
              aria-pressed={assistantOpen}
              title={assistantOpen ? '隐藏资料助手' : '显示资料助手'}
            >
              <MessageSquareText size={16} aria-hidden="true" />
              <span>{assistantOpen ? '隐藏助手' : '资料助手'}</span>
            </button>
            <AppLink to="/admin" className="site-header__admin">
              <FolderCog size={16} strokeWidth={2} aria-hidden="true" />
              <span>资料后台</span>
            </AppLink>
          </div>
        </div>
      </header>

      <div className="study-stage">
        <main className="study-docs">
          <div className="study-toolbar">
            <div className="study-toolbar__title">
              <h1>学习区</h1>
              <span>拖动分隔条可调整每份资料的显示大小</span>
            </div>
            <div className="study-toolbar__actions">
              {isFullscreen && (
                <button
                  type="button"
                  className={`assistant-toggle ${assistantOpen ? 'is-active' : ''}`}
                  onClick={() => setAssistantOpen((open) => !open)}
                  aria-pressed={assistantOpen}
                  title={assistantOpen ? '隐藏资料助手' : '显示资料助手'}
                >
                  <MessageSquareText size={16} aria-hidden="true" />
                  <span>{assistantOpen ? '隐藏助手' : '资料助手'}</span>
                </button>
              )}
              <div className="layout-switch" role="group" aria-label="同屏文档数量">
                {LAYOUT_OPTIONS.map((option) => (
                  <button
                    key={option.count}
                    type="button"
                    className={`layout-switch__btn ${paneCount === option.count ? 'is-active' : ''}`}
                    aria-pressed={paneCount === option.count}
                    onClick={() => changePaneCount(option.count)}
                    title={`${option.label}同屏`}
                  >
                    <LayoutIcon count={option.count} />
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="fullscreen-toggle"
                onClick={toggleFullscreen}
                aria-pressed={isFullscreen}
                title={isFullscreen ? '退出全屏（Esc）' : '全屏显示学习区'}
              >
                {isFullscreen ? (
                  <Minimize2 size={16} aria-hidden="true" />
                ) : (
                  <Maximize2 size={16} aria-hidden="true" />
                )}
                <span>{isFullscreen ? '退出全屏' : '全屏'}</span>
              </button>
            </div>
          </div>

          {docsError && (
            <div className="study-error" role="alert">
              资料列表加载失败：{docsError}。请刷新页面重试。
            </div>
          )}

          <div className={`study-grid study-grid--${paneCount}`} style={gridStyle} ref={gridRef}>
            {Array.from({ length: paneCount }).map((_, index) => (
              <div className="study-cell" key={index} style={paneStyles[index]}>
                <DocumentPane
                  docMeta={paneDocs[index]}
                  docs={docs}
                  docsLoading={docsLoading}
                  pickerOpen={openPicker === index}
                  highlighted={!!paneDocs[index] && highlightDocId === paneDocs[index]?.id}
                  onOpenPicker={() => setOpenPicker(index)}
                  onClosePicker={() => setOpenPicker((current) => (current === index ? null : current))}
                  onPick={(doc) => pickDoc(index, doc)}
                  onClear={() => clearDoc(index)}
                />
              </div>
            ))}

            {paneCount === 2 && (
              <Splitter
                orientation="vertical"
                label="调整左右文档宽度"
                style={{ gridColumn: 2, gridRow: 1 }}
                onPointerDown={(event) => startDrag(event, 'twoCol', 'x')}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowLeft') { event.preventDefault(); nudge('twoCol', -0.03); }
                  if (event.key === 'ArrowRight') { event.preventDefault(); nudge('twoCol', 0.03); }
                }}
                onDoubleClick={() => resetRatio('twoCol')}
              />
            )}

            {paneCount === 3 && (
              <>
                <Splitter
                  orientation="vertical"
                  label="调整左侧与右侧文档宽度"
                  style={{ gridColumn: 2, gridRow: '1 / 4' }}
                  onPointerDown={(event) => startDrag(event, 'threeCol', 'x')}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowLeft') { event.preventDefault(); nudge('threeCol', -0.03); }
                    if (event.key === 'ArrowRight') { event.preventDefault(); nudge('threeCol', 0.03); }
                  }}
                  onDoubleClick={() => resetRatio('threeCol')}
                />
                <Splitter
                  orientation="horizontal"
                  label="调整右侧上下文档高度"
                  style={{ gridColumn: 3, gridRow: 2 }}
                  onPointerDown={(event) => startDrag(event, 'threeRow', 'y')}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowUp') { event.preventDefault(); nudge('threeRow', -0.03); }
                    if (event.key === 'ArrowDown') { event.preventDefault(); nudge('threeRow', 0.03); }
                  }}
                  onDoubleClick={() => resetRatio('threeRow')}
                />
              </>
            )}

            {paneCount === 4 && (
              <>
                <Splitter
                  orientation="vertical"
                  label="调整左右两列文档宽度"
                  style={{ gridColumn: 2, gridRow: '1 / 4' }}
                  onPointerDown={(event) => startDrag(event, 'fourCol', 'x')}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowLeft') { event.preventDefault(); nudge('fourCol', -0.03); }
                    if (event.key === 'ArrowRight') { event.preventDefault(); nudge('fourCol', 0.03); }
                  }}
                  onDoubleClick={() => resetRatio('fourCol')}
                />
                <Splitter
                  orientation="horizontal"
                  label="调整上下两行文档高度"
                  style={{ gridColumn: '1 / 4', gridRow: 2 }}
                  onPointerDown={(event) => startDrag(event, 'fourRow', 'y')}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowUp') { event.preventDefault(); nudge('fourRow', -0.03); }
                    if (event.key === 'ArrowDown') { event.preventDefault(); nudge('fourRow', 0.03); }
                  }}
                  onDoubleClick={() => resetRatio('fourRow')}
                />
              </>
            )}
          </div>
        </main>

        <AssistantPanel
          open={assistantOpen}
          docs={selectedDocs}
          onClose={() => setAssistantOpen(false)}
          onLocate={locateDoc}
        />
      </div>
    </div>
  );
}
