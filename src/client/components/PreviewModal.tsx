import { useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';
import Modal from './Modal';
import DocView from './DocView';
import { useApp } from '../app-context';
import { SUBJECT_LABEL, TYPE_LABEL, formatBytes } from '../../shared/constants';
import type { DocumentDetail, DocumentMeta } from '../../shared/types';

interface PreviewModalProps {
  doc: DocumentMeta;
  onClose: () => void;
}

export default function PreviewModal({ doc, onClose }: PreviewModalProps) {
  const { loadDoc } = useApp();
  const [detail, setDetail] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    loadDoc(doc.id)
      .then((loaded) => {
        if (cancelled) return;
        setDetail(loaded);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : '资料加载失败');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [doc.id, loadDoc, tick]);

  return (
    <Modal
      title={doc.title}
      subtitle={`${SUBJECT_LABEL[doc.subject]} · ${TYPE_LABEL[doc.type]} · ${formatBytes(doc.size)}`}
      onClose={onClose}
      size="xl"
      flush
    >
      <div className="preview-body">
        {loading && (
          <div className="doc-state">
            <span className="spinner" aria-hidden="true" />
            <p>正在打开资料…</p>
          </div>
        )}
        {!loading && error && (
          <div className="doc-state doc-state--error">
            <p>打开资料失败：{error}</p>
            <button
              type="button"
              className="btn btn--paper btn--sm"
              onClick={() => setTick((value) => value + 1)}
            >
              <RotateCw size={14} aria-hidden="true" />
              重试
            </button>
          </div>
        )}
        {!loading && !error && detail && <DocView detail={detail} />}
      </div>
    </Modal>
  );
}
