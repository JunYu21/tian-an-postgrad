import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  FolderOpen,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppLink } from '../../App';
import { useApp } from '../../app-context';
import Modal from '../../components/Modal';
import EditDocModal from '../../components/EditDocModal';
import PreviewModal from '../../components/PreviewModal';
import UploadModal from '../../components/UploadModal';
import { api } from '../../lib/api';
import {
  SUBJECTS,
  SUBJECT_COLOR,
  SUBJECT_LABEL,
  TYPE_LABEL,
  formatBytes,
  relativeDate,
} from '../../../shared/constants';
import type { DocType, DocumentMeta, Subject } from '../../../shared/types';

interface AdminDocsPageProps {
  type: DocType;
}

function SelectBox({
  checked,
  indeterminate = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate && !checked;
  }, [indeterminate, checked]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className="select-box"
      checked={checked}
      onChange={onChange}
      aria-label={label}
    />
  );
}

export default function AdminDocsPage({ type }: AdminDocsPageProps) {
  const { docs, docsLoading, docsError, refreshDocs } = useApp();
  const [subjectFilter, setSubjectFilter] = useState<'all' | Subject>('all');
  const [search, setSearch] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<DocumentMeta | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentMeta | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<DocumentMeta | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [batchTargets, setBatchTargets] = useState<DocumentMeta[]>([]);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [batchError, setBatchError] = useState('');
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<number | null>(null);

  const typeLabel = TYPE_LABEL[type];
  const otherType: DocType = type === 'courseware' ? 'exercise' : 'courseware';

  useEffect(() => {
    return () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    };
  }, []);

  const showNotice = (message: string) => {
    setNotice(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 4500);
  };

  const typeDocs = useMemo(() => docs.filter((doc) => doc.type === type), [docs, type]);

  const subjectCounts = useMemo(() => {
    const counts: Record<Subject, number> = { math: 0, english: 0, politics: 0, major: 0 };
    for (const doc of typeDocs) counts[doc.subject] += 1;
    return counts;
  }, [typeDocs]);

  const filteredDocs = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return typeDocs.filter((doc) => {
      if (subjectFilter !== 'all' && doc.subject !== subjectFilter) return false;
      if (!keyword) return true;
      return (
        doc.title.toLowerCase().includes(keyword) ||
        doc.description.toLowerCase().includes(keyword) ||
        doc.file_name.toLowerCase().includes(keyword)
      );
    });
  }, [typeDocs, subjectFilter, search]);

  const hasFilter = subjectFilter !== 'all' || search.trim() !== '';

  // 切换筛选或搜索条件后，清空勾选，避免误删看不见的资料。
  useEffect(() => {
    setSelectedIds(new Set());
  }, [type, subjectFilter, search]);

  // 资料列表刷新（删除、取消上传等）后，移除已经不存在的勾选项。
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const valid = new Set(typeDocs.map((doc) => doc.id));
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (valid.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [typeDocs]);

  const selectedDocs = useMemo(
    () => filteredDocs.filter((doc) => selectedIds.has(doc.id)),
    [filteredDocs, selectedIds],
  );
  const selectedCount = selectedDocs.length;
  const allSelected = filteredDocs.length > 0 && selectedCount === filteredDocs.length;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      if (filteredDocs.length > 0 && filteredDocs.every((doc) => prev.has(doc.id))) {
        return new Set();
      }
      return new Set(filteredDocs.map((doc) => doc.id));
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const openBatchDelete = () => {
    if (selectedDocs.length === 0) return;
    setBatchError('');
    setBatchTargets(selectedDocs);
  };

  const handleBatchDelete = async () => {
    if (batchDeleting || batchTargets.length === 0) return;
    setBatchDeleting(true);
    setBatchError('');
    const count = batchTargets.length;
    try {
      const res = await api.deleteDocuments(batchTargets.map((doc) => doc.id));
      setBatchTargets([]);
      clearSelection();
      const failed = res.failed || 0;
      showNotice(
        failed > 0
          ? `已删除 ${res.deleted} 份${typeLabel}，另有 ${failed} 份未能删除，请稍后重试`
          : `已删除 ${count} 份${typeLabel}`,
      );
      try {
        await refreshDocs();
      } catch {
        /* docsError banner shows refresh failure */
      }
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : '批量删除失败，请稍后重试。');
    } finally {
      setBatchDeleting(false);
    }
  };

  const handleUploaded = async (doc: DocumentMeta) => {
    setUploadOpen(false);
    showNotice(`已上传《${doc.title}》`);
    try {
      await refreshDocs();
    } catch {
      /* docsError banner shows refresh failure */
    }
  };

  const handleSaved = async (doc: DocumentMeta) => {
    setEditingDoc(null);
    showNotice('资料信息已保存');
    try {
      await refreshDocs();
    } catch {
      /* docsError banner shows refresh failure */
    }
  };

  const handleDelete = async () => {
    if (!deletingDoc || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await api.deleteDocument(deletingDoc.id);
      const { id, title } = deletingDoc;
      setDeletingDoc(null);
      setSelectedIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showNotice(`已删除《${title}》`);
      try {
        await refreshDocs();
      } catch {
        /* docsError banner shows refresh failure */
      }
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : '删除失败，请稍后重试。');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="admin-page">
      <header className="admin-page__head">
        <div>
          <span className="section-kicker">资料后台 · {typeLabel}</span>
          <h1>{typeLabel}管理</h1>
          <p>
            {type === 'courseware'
              ? '把讲义、笔记和知识点整理放进来，学习区随时分屏查看。'
              : '把题库、真题和专项练习放进来，和课件对照着学。'}
          </p>
        </div>
        <div className="admin-page__actions">
          <AppLink to={otherType === 'courseware' ? '/admin/courseware' : '/admin/exercise'} className="btn btn--ghost">
            去{TYPE_LABEL[otherType]}管理
          </AppLink>
          <button type="button" className="btn btn--primary" onClick={() => setUploadOpen(true)}>
            <Plus size={17} aria-hidden="true" />
            上传{typeLabel}
          </button>
        </div>
      </header>

      {notice && (
        <div className="admin-notice" role="status">
          <CheckCircle2 size={17} aria-hidden="true" />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="关闭提示">
            <X size={15} />
          </button>
        </div>
      )}

      {docsError && (
        <div className="admin-error" role="alert">
          <span>资料列表加载失败：{docsError}</span>
          <button
            type="button"
            className="btn btn--paper btn--sm"
            onClick={() => refreshDocs().catch(() => undefined)}
          >
            <RotateCw size={14} aria-hidden="true" />
            重试
          </button>
        </div>
      )}

      <section className="docs-panel">
        <div className="docs-toolbar">
          <div className="filter-chips" role="group" aria-label="按学科筛选">
            <button
              type="button"
              className={`filter-chip ${subjectFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setSubjectFilter('all')}
              aria-pressed={subjectFilter === 'all'}
            >
              全部
              <span>{typeDocs.length}</span>
            </button>
            {SUBJECTS.map((item) => (
              <button
                key={item}
                type="button"
                className={`filter-chip ${subjectFilter === item ? 'is-active' : ''}`}
                onClick={() => setSubjectFilter(item)}
                aria-pressed={subjectFilter === item}
              >
                <span
                  className="subject-dot"
                  style={{ background: SUBJECT_COLOR[item] }}
                  aria-hidden="true"
                />
                {SUBJECT_LABEL[item]}
                <span>{subjectCounts[item]}</span>
              </button>
            ))}
          </div>
          <label className="search-box">
            <Search size={16} aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`搜索${typeLabel}名称或简介`}
              aria-label={`搜索${typeLabel}`}
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="清空搜索">
                <X size={14} />
              </button>
            )}
          </label>
        </div>

        {selectedCount > 0 && (
          <div className="bulk-bar" role="region" aria-label="批量操作">
            <span className="bulk-bar__info">
              已选 <strong>{selectedCount}</strong> 份{typeLabel}
              {selectedCount < filteredDocs.length && (
                <span className="bulk-bar__total">（当前列表共 {filteredDocs.length} 份）</span>
              )}
            </span>
            <div className="bulk-bar__actions">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={clearSelection}
                disabled={batchDeleting}
              >
                取消选择
              </button>
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={openBatchDelete}
                disabled={batchDeleting}
              >
                <Trash2 size={15} aria-hidden="true" />
                批量删除
              </button>
            </div>
          </div>
        )}

        {docsLoading ? (
          <div className="table-skeleton" aria-label="正在加载资料">
            <span />
            <span />
            <span />
            <span />
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="docs-empty">
            <span className="docs-empty__icon" aria-hidden="true">
              <FolderOpen size={28} strokeWidth={1.6} />
            </span>
            <strong>{hasFilter ? '没有找到匹配的资料' : `还没有${typeLabel}资料`}</strong>
            <p>
              {hasFilter
                ? '换一个学科或关键词试试。'
                : `上传第一份${typeLabel}，它会立刻出现在学习区的文档选择器里。`}
            </p>
            {hasFilter ? (
              <button
                type="button"
                className="btn btn--paper btn--sm"
                onClick={() => {
                  setSubjectFilter('all');
                  setSearch('');
                }}
              >
                清除筛选
              </button>
            ) : (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setUploadOpen(true)}>
                <Plus size={15} aria-hidden="true" />
                上传{typeLabel}
              </button>
            )}
          </div>
        ) : (
          <div className="docs-table-wrap">
            <table className="docs-table">
              <thead>
                <tr>
                  <th>
                    <label className="docs-table__select">
                      <SelectBox
                        checked={allSelected}
                        indeterminate={selectedCount > 0}
                        onChange={toggleSelectAll}
                        label={`全选当前列表的${typeLabel}（${filteredDocs.length} 份）`}
                      />
                      <span>资料名称</span>
                    </label>
                  </th>
                  <th>学科</th>
                  <th>格式 / 大小</th>
                  <th>更新时间</th>
                  <th className="ta-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc) => {
                  const ext = doc.file_name.split('.').pop()?.toUpperCase() || 'DOC';
                  const isSelected = selectedIds.has(doc.id);
                  return (
                    <tr key={doc.id} className={isSelected ? 'is-selected' : ''}>
                      <td>
                        <div className="doc-select-row">
                          <SelectBox
                            checked={isSelected}
                            onChange={() => toggleSelect(doc.id)}
                            label={`选择：${doc.title}`}
                          />
                          <button
                            type="button"
                            className="doc-cell"
                            onClick={() => setPreviewDoc(doc)}
                            title="点击预览"
                          >
                            <span
                              className="doc-cell__icon"
                              style={{
                                color: SUBJECT_COLOR[doc.subject],
                                background: `${SUBJECT_COLOR[doc.subject]}14`,
                              }}
                              aria-hidden="true"
                            >
                              <FileText size={18} />
                            </span>
                            <span className="doc-cell__text">
                              <strong>{doc.title}</strong>
                              <small>{doc.description || '暂无简介'}</small>
                            </span>
                          </button>
                        </div>
                      </td>
                      <td>
                        <span className="table-subject">
                          <span
                            className="subject-dot"
                            style={{ background: SUBJECT_COLOR[doc.subject] }}
                            aria-hidden="true"
                          />
                          {SUBJECT_LABEL[doc.subject]}
                        </span>
                      </td>
                      <td>
                        <span className="table-format">{ext}</span>
                        <small className="table-size">{formatBytes(doc.size)}</small>
                      </td>
                      <td>
                        <span className="table-date">{relativeDate(doc.updated_at)}</span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-action"
                            onClick={() => setPreviewDoc(doc)}
                            aria-label={`预览：${doc.title}`}
                            title="预览"
                          >
                            <Eye size={15} aria-hidden="true" />
                            <span>预览</span>
                          </button>
                          <button
                            type="button"
                            className="row-action"
                            onClick={() => setEditingDoc(doc)}
                            aria-label={`编辑：${doc.title}`}
                            title="编辑信息"
                          >
                            <Pencil size={15} aria-hidden="true" />
                            <span>编辑</span>
                          </button>
                          <button
                            type="button"
                            className="row-action row-action--danger"
                            onClick={() => {
                              setDeleteError('');
                              setDeletingDoc(doc);
                            }}
                            aria-label={`删除：${doc.title}`}
                            title="删除"
                          >
                            <Trash2 size={15} aria-hidden="true" />
                            <span>删除</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {uploadOpen && (
        <UploadModal
          defaultType={type}
          onClose={() => setUploadOpen(false)}
          onUploaded={handleUploaded}
        />
      )}

      {editingDoc && (
        <EditDocModal
          doc={editingDoc}
          onClose={() => setEditingDoc(null)}
          onSaved={handleSaved}
        />
      )}

      {previewDoc && <PreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}

      {batchTargets.length > 0 && (
        <Modal
          title={`删除选中的 ${batchTargets.length} 份${typeLabel}？`}
          onClose={() => {
            if (!batchDeleting) setBatchTargets([]);
          }}
          size="sm"
        >
          <div className="confirm">
            <p className="confirm__text">
              确定删除下面 {batchTargets.length} 份{typeLabel}吗？资料文件和学习区里对它们的引用都会一并移除，删除后无法恢复。
            </p>
            <ul className="confirm-list">
              {batchTargets.slice(0, 6).map((doc) => (
                <li key={doc.id}>{doc.title}</li>
              ))}
              {batchTargets.length > 6 && (
                <li className="confirm-list__more">…等共 {batchTargets.length} 份</li>
              )}
            </ul>
            {batchError && (
              <div className="form-error" role="alert">
                {batchError}
              </div>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setBatchTargets([])}
                disabled={batchDeleting}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={handleBatchDelete}
                disabled={batchDeleting}
              >
                {batchDeleting ? '删除中…' : `确认删除 ${batchTargets.length} 份`}
                {!batchDeleting && <Trash2 size={15} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {deletingDoc && (
        <Modal
          title="删除这份资料？"
          onClose={() => {
            if (!deleting) setDeletingDoc(null);
          }}
          size="sm"
        >
          <div className="confirm">
            <p className="confirm__text">
              确定删除《{deletingDoc.title}》吗？资料文件和学习区里对它的引用都会一并移除，删除后无法恢复。
            </p>
            {deleteError && (
              <div className="form-error" role="alert">
                {deleteError}
              </div>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setDeletingDoc(null)}
                disabled={deleting}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? '删除中…' : '确认删除'}
                {!deleting && <Trash2 size={15} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}
