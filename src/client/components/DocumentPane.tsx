import { useEffect, useState } from 'react';
import { ChevronDown, FilePlus2, FileText, Plus, RotateCw } from 'lucide-react';
import { useApp } from '../app-context';
import { SUBJECT_COLOR, SUBJECT_LABEL, TYPE_LABEL } from '../../shared/constants';
import type { DocumentDetail, DocumentMeta } from '../../shared/types';
import DocView from './DocView';
import DocumentPicker from './DocumentPicker';

interface DocumentPaneProps {
  docMeta: DocumentMeta | null;
  docs: DocumentMeta[];
  docsLoading: boolean;
  pickerOpen: boolean;
  highlighted: boolean;
  onOpenPicker: () => void;
  onClosePicker: () => void;
  onPick: (doc: DocumentMeta) => void;
  onClear: () => void;
}

export default function DocumentPane({
  docMeta,
  docs,
  docsLoading,
  pickerOpen,
  highlighted,
  onOpenPicker,
  onClosePicker,
  onPick,
  onClear,
}: DocumentPaneProps) {
  const { loadDoc } = useApp();
  const [detail, setDetail] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const docId = docMeta?.id ?? null;

  useEffect(() => {
    if (!docId) {
      setDetail(null);
      setError('');
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    loadDoc(docId)
      .then((loaded) => {
        if (cancelled) return;
        setDetail(loaded);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : '资料加载失败');
        setDetail(null);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [docId, loadDoc, reloadTick]);

  const detailReady = !!detail && detail.id === docId;
  const showBody = detailReady && !error;

  return (
    <section
      className={`pane ${pickerOpen ? 'has-picker-open' : ''} ${highlighted ? 'is-highlighted' : ''}`}
      aria-label={docMeta ? `文档分屏：${docMeta.title}` : '空白文档分屏'}
    >
      <header className="pane__head">
        <div className="pane__title">
          {docMeta ? (
            <>
              <span className="pane__doc-title" title={docMeta.title}>
                {docMeta.title}
              </span>
              <span className="pane__meta">
                <span
                  className="subject-dot"
                  style={{ background: SUBJECT_COLOR[docMeta.subject] }}
                  aria-hidden="true"
                />
                {SUBJECT_LABEL[docMeta.subject]} · {TYPE_LABEL[docMeta.type]}
              </span>
            </>
          ) : (
            <span className="pane__doc-title pane__doc-title--empty">
              {docsLoading ? '正在整理资料…' : '未选择资料'}
            </span>
          )}
        </div>
        <button
          type="button"
          className={`pane__switch ${pickerOpen ? 'is-open' : ''}`}
          onClick={onOpenPicker}
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          aria-label={docMeta ? `更换文档：${docMeta.title}` : '选择文档'}
        >
          <FileText size={15} aria-hidden="true" />
          <span>选择文档</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </header>

      <div className="pane__body">
        {loading && showBody && <div className="pane__loading-bar" aria-hidden="true" />}

        {!docMeta && !docsLoading && (
          <div className="pane__empty">
            <span className="pane__empty-icon" aria-hidden="true">
              <FilePlus2 size={26} strokeWidth={1.6} />
            </span>
            <strong>这个分屏还是空的</strong>
            <p>从课件或习题里选一份资料开始阅读</p>
            <button type="button" className="btn btn--paper" onClick={onOpenPicker}>
              <Plus size={15} aria-hidden="true" />
              选择文档
            </button>
          </div>
        )}

        {!docMeta && docsLoading && (
          <div className="doc-state">
            <span className="spinner" aria-hidden="true" />
            <p>正在加载资料…</p>
          </div>
        )}

        {docMeta && !showBody && !error && (
          <div className="doc-state">
            <span className="spinner" aria-hidden="true" />
            <p>正在打开资料…</p>
          </div>
        )}

        {docMeta && error && (
          <div className="doc-state doc-state--error">
            <p>打开资料失败：{error}</p>
            <button
              type="button"
              className="btn btn--paper btn--sm"
              onClick={() => setReloadTick((tick) => tick + 1)}
            >
              <RotateCw size={14} aria-hidden="true" />
              重试
            </button>
          </div>
        )}

        {docMeta && showBody && (
          <div className={`pane__content ${loading ? 'is-refreshing' : ''}`}>
            <DocView detail={detail} />
          </div>
        )}
      </div>

      <DocumentPicker
        open={pickerOpen}
        docs={docs}
        activeDocId={docId}
        onPick={(doc) => {
          onPick(doc);
          onClosePicker();
        }}
        onClear={() => {
          onClear();
          onClosePicker();
        }}
        onClose={onClosePicker}
      />
    </section>
  );
}
