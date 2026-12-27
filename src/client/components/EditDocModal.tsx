import { useState } from 'react';
import type { FormEvent } from 'react';
import { Save } from 'lucide-react';
import Modal from './Modal';
import { api } from '../lib/api';
import {
  SUBJECTS,
  SUBJECT_LABEL,
  TYPE_LABEL,
  TYPES,
} from '../../shared/constants';
import type { DocType, DocumentMeta, Subject } from '../../shared/types';

interface EditDocModalProps {
  doc: DocumentMeta;
  onClose: () => void;
  onSaved: (doc: DocumentMeta) => void;
}

export default function EditDocModal({ doc, onClose, onSaved }: EditDocModalProps) {
  const [title, setTitle] = useState(doc.title);
  const [type, setType] = useState<DocType>(doc.type);
  const [subject, setSubject] = useState<Subject>(doc.subject);
  const [description, setDescription] = useState(doc.description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('资料名称不能为空。');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const updated = await api.updateDocument(doc.id, {
        title: cleanTitle,
        type,
        subject,
        description: description.trim(),
      });
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请稍后重试。');
      setBusy(false);
    }
  };

  return (
    <Modal
      title="编辑资料信息"
      subtitle="只修改分类和简介，不会改动文件内容。"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span className="field__label">资料名称</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            disabled={busy}
            autoFocus
          />
        </label>

        <div className="field">
          <span className="field__label">资料类型</span>
          <div className="type-options" role="radiogroup" aria-label="资料类型">
            {TYPES.map((item) => (
              <button
                key={item}
                type="button"
                role="radio"
                aria-checked={type === item}
                className={`type-option ${type === item ? 'is-active' : ''}`}
                onClick={() => setType(item)}
                disabled={busy}
              >
                <span className="type-option__dot" aria-hidden="true" />
                <span>
                  <strong>{TYPE_LABEL[item]}</strong>
                  <small>{item === 'courseware' ? '课件、笔记、讲义' : '题库、真题、练习'}</small>
                </span>
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="field__label">学科方向</span>
          <select
            value={subject}
            onChange={(event) => setSubject(event.target.value as Subject)}
            disabled={busy}
          >
            {SUBJECTS.map((item) => (
              <option key={item} value={item}>
                {SUBJECT_LABEL[item]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field__label">
            内容简介 <em>选填</em>
          </span>
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={200}
            disabled={busy}
            placeholder="一句话说明这份资料讲什么"
          />
        </label>

        {type !== doc.type && (
          <p className="form-note">
            类型改为「{TYPE_LABEL[type]}」后，这份资料会移到对应的管理页。
          </p>
        )}

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? '保存中…' : '保存修改'}
            {!busy && <Save size={16} aria-hidden="true" />}
          </button>
        </div>
      </form>
    </Modal>
  );
}
