import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderOpen,
  Search,
  X,
} from 'lucide-react';
import { AppLink } from '../App';
import {
  SUBJECT_COLOR,
  SUBJECT_LABEL,
  SUBJECTS,
  TYPE_LABEL,
  TYPES,
  isDocType,
  isSubject,
} from '../../shared/constants';
import type { DocType, DocumentMeta, Subject } from '../../shared/types';

interface DocumentPickerProps {
  open: boolean;
  docs: DocumentMeta[];
  activeDocId: string | null;
  onPick: (doc: DocumentMeta) => void;
  onClear: () => void;
  onClose: () => void;
}

export default function DocumentPicker({
  open,
  docs,
  activeDocId,
  onPick,
  onClear,
  onClose,
}: DocumentPickerProps) {
  const activeDoc = docs.find((doc) => doc.id === activeDocId) || null;
  const [stepType, setStepType] = useState<DocType | null>(activeDoc?.type ?? null);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [search, setSearch] = useState('');
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setStepType(activeDoc?.type ?? null);
    setSubject(null);
    setSearch('');
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // Only reset when the picker is opened; docs changes should not reset the user's step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const counts = useMemo(() => {
    const byType: Record<DocType, number> = { courseware: 0, exercise: 0 };
    const byTypeSubject: Record<string, number> = {};
    for (const doc of docs) {
      byType[doc.type] += 1;
      const key = `${doc.type}:${doc.subject}`;
      byTypeSubject[key] = (byTypeSubject[key] || 0) + 1;
    }
    return { byType, byTypeSubject };
  }, [docs]);

  const visibleDocs = useMemo(() => {
    if (!stepType || !subject) return [];
    const keyword = search.trim().toLowerCase();
    return docs.filter((doc) => {
      if (doc.type !== stepType || doc.subject !== subject) return false;
      if (!keyword) return true;
      return (
        doc.title.toLowerCase().includes(keyword) ||
        doc.description.toLowerCase().includes(keyword)
      );
    });
  }, [docs, stepType, subject, search]);

  if (!open) return null;

  const activeType = isDocType(stepType) ? stepType : null;
  const activeSubject = isSubject(subject) ? subject : null;
  const validActiveDoc =
    activeDoc && docs.some((doc) => doc.id === activeDoc.id) ? activeDoc : null;

  return (
    <div className="picker-layer">
      <button
        type="button"
        className="picker-backdrop"
        aria-label="关闭文档选择"
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        className="doc-picker"
        role="dialog"
        aria-label="选择文档"
        ref={pickerRef}
        onKeyDown={(event) => {
          if (event.key === 'Tab') {
            const focusables = pickerRef.current?.querySelectorAll<HTMLElement>(
              'button:not([disabled]), input, a[href]',
            );
            if (!focusables || focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first.focus();
            }
          }
        }}
      >
        <div className="doc-picker__head">
          <div>
            <strong>选择文档</strong>
            <span>先选类型，再选学科</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="关闭"
            title="关闭"
          >
            <X size={17} />
          </button>
        </div>

        <div className="doc-picker__body">
          <div className="doc-picker__types" role="tablist" aria-label="资料类型">
            {TYPES.map((type) => {
              const selected = activeType === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`picker-type ${selected ? 'is-active' : ''}`}
                  onClick={() => {
                    setStepType(type);
                    setSubject(null);
                    setSearch('');
                  }}
                >
                  {type === 'courseware' ? (
                    <BookOpen size={17} aria-hidden="true" />
                  ) : (
                    <FileText size={17} aria-hidden="true" />
                  )}
                  <span className="picker-type__name">{TYPE_LABEL[type]}</span>
                  <span className="picker-type__count">{counts.byType[type]}</span>
                  <ChevronRight size={15} className="picker-type__arrow" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="doc-picker__panel">
            {!activeType && (
              <div className="picker-hint">
                <div className="picker-hint__mark" aria-hidden="true">
                  1
                </div>
                <p>先选择左侧的「课件」或「习题」</p>
                <span>右侧会接着出现四个学科方向，选好后再挑具体文档。</span>
              </div>
            )}

            {activeType && !activeSubject && (
              <div className="picker-subjects">
                <div className="picker-subjects__title">
                  {TYPE_LABEL[activeType]} · 选择学科方向
                </div>
                <div className="picker-subject-list">
                  {SUBJECTS.map((item) => {
                    const count = counts.byTypeSubject[`${activeType}:${item}`] || 0;
                    return (
                      <button
                        key={item}
                        type="button"
                        className="picker-subject"
                        onClick={() => {
                          setSubject(item);
                          setSearch('');
                        }}
                      >
                        <span
                          className="subject-dot"
                          style={{ background: SUBJECT_COLOR[item] }}
                          aria-hidden="true"
                        />
                        <span className="picker-subject__name">{SUBJECT_LABEL[item]}</span>
                        <span className="picker-subject__count">{count} 份</span>
                        <ChevronRight size={15} aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeType && activeSubject && (
              <div className="picker-docs">
                <div className="picker-docs__bar">
                  <button
                    type="button"
                    className="picker-back"
                    onClick={() => {
                      setSubject(null);
                      setSearch('');
                    }}
                  >
                    <ChevronLeft size={15} aria-hidden="true" />
                    学科
                  </button>
                  <span className="picker-crumb">
                    {TYPE_LABEL[activeType]} / {SUBJECT_LABEL[activeSubject]}
                  </span>
                </div>
                <label className="picker-search">
                  <Search size={14} aria-hidden="true" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={`在${SUBJECT_LABEL[activeSubject]}${TYPE_LABEL[activeType]}中搜索`}
                    aria-label="搜索文档"
                  />
                  {search && (
                    <button
                      type="button"
                      className="picker-search__clear"
                      onClick={() => setSearch('')}
                      aria-label="清空搜索"
                    >
                      <X size={13} />
                    </button>
                  )}
                </label>
                <div className="picker-doc-list">
                  {visibleDocs.length === 0 ? (
                    <div className="picker-empty">
                      <FolderOpen size={22} aria-hidden="true" />
                      <p>{search ? '没有找到匹配的资料' : '这个分类下还没有资料'}</p>
                      {!search && (
                        <AppLink
                          to={activeType === 'courseware' ? '/admin/courseware' : '/admin/exercise'}
                          className="text-link"
                          onClick={onClose}
                        >
                          去后台上传
                        </AppLink>
                      )}
                    </div>
                  ) : (
                    visibleDocs.map((doc) => {
                      const selected = doc.id === activeDocId;
                      const ext = doc.file_name.split('.').pop()?.toUpperCase() || 'DOC';
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          className={`picker-doc ${selected ? 'is-active' : ''}`}
                          onClick={() => onPick(doc)}
                        >
                          <span
                            className="picker-doc__icon"
                            style={{ color: SUBJECT_COLOR[doc.subject] }}
                          >
                            {doc.source_kind === 'file' ? (
                              <FileText size={17} aria-hidden="true" />
                            ) : (
                              <BookOpen size={17} aria-hidden="true" />
                            )}
                          </span>
                          <span className="picker-doc__text">
                            <strong>{doc.title}</strong>
                            <small>
                              {TYPE_LABEL[doc.type]} · {ext}
                              {doc.description ? ` · ${doc.description}` : ''}
                            </small>
                          </span>
                          {selected && <Check size={16} className="picker-doc__check" aria-hidden="true" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {validActiveDoc && (
          <div className="doc-picker__foot">
            <span className="doc-picker__current">
              当前：{validActiveDoc.title}
            </span>
            <button
              type="button"
              className="doc-picker__clear"
              onClick={() => {
                onClear();
                onClose();
              }}
            >
              <X size={13} aria-hidden="true" />
              清空这个分屏
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
