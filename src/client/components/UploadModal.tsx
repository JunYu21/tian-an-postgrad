import { useRef, useState } from 'react';
import type { DragEvent, FormEvent } from 'react';
import { FileText, FileUp, LoaderCircle, UploadCloud, X } from 'lucide-react';
import Modal from './Modal';
import { api } from '../lib/api';
import { extractForUpload } from '../lib/extract';
import {
  SUBJECTS,
  SUBJECT_LABEL,
  TYPE_LABEL,
  TYPES,
  formatBytes,
} from '../../shared/constants';
import type { DocType, DocumentMeta, Subject } from '../../shared/types';

interface UploadModalProps {
  defaultType: DocType;
  onClose: () => void;
  onUploaded: (doc: DocumentMeta) => void;
}

const ACCEPT = '.pdf,.docx,.txt,.md';
// 与 Worker 保持一致：分片上传，单文件安全上限 1GB；不再有 20MB 限制。
const MAX_BYTES = 1024 * 1024 * 1024;

function allowedFile(file: File): string {
  const name = file.name.toLowerCase();
  if (name.endsWith('.doc')) return '旧版 .doc 暂不支持，请在 Word 中另存为 .docx 后再上传。';
  if (!/\.(pdf|docx|txt|md)$/.test(name)) return '仅支持 PDF、DOCX、TXT、MD 文件。';
  if (file.size === 0) return '这个文件是空的，请换一个文件。';
  if (file.size > MAX_BYTES) return '单个文件不能超过 1GB。';
  return '';
}

export default function UploadModal({ defaultType, onClose, onUploaded }: UploadModalProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<DocType>(defaultType);
  const [subject, setSubject] = useState<Subject>('math');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const chooseFile = (next: File | null) => {
    if (!next) return;
    const problem = allowedFile(next);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    setFile(next);
    if (!title.trim()) {
      setTitle(next.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragOver(false);
    if (busy) return;
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) chooseFile(dropped);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('请填写资料名称。');
      return;
    }
    if (!file) {
      setError('请选择一个 PDF、DOCX、TXT 或 MD 文件。');
      return;
    }
    const problem = allowedFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    let uploadId: string | null = null;
    let finalizeStarted = false;
    try {
      setStage('正在读取文件内容…');
      await new Promise((resolve) => window.setTimeout(resolve, 30));
      const extracted = await extractForUpload(file, setStage);

      setStage('正在准备分片上传…');
      const session = await api.initUpload(file.name, file.size);
      uploadId = session.uploadId;
      for (let index = 0; index < session.chunkCount; index += 1) {
        const start = index * session.chunkSize;
        const end = Math.min(file.size, start + session.chunkSize);
        setStage(
          session.chunkCount > 1
            ? `正在上传文件分片 ${index + 1} / ${session.chunkCount}…`
            : '正在上传文件…',
        );
        await api.uploadPart(session.uploadId, index, file.slice(start, end));
      }

      setStage('正在保存资料…');
      finalizeStarted = true;
      const created = await api.createDocument({
        title: cleanTitle,
        type,
        subject,
        description: description.trim(),
        content_text: extracted.contentText,
        preview_html: extracted.previewHtml,
        uploadId: session.uploadId,
      });
      onUploaded(created);
    } catch (err) {
      if (uploadId && !finalizeStarted) {
        // 只清理还没进入保存阶段的已传分片；保存阶段失败时由服务端自行回滚，避免误删已入库文件。
        api.cancelUpload(uploadId).catch(() => undefined);
      }
      setError(err instanceof Error ? err.message : '上传失败，请稍后重试。');
      setBusy(false);
      setStage('');
    }
  };

  return (
    <Modal
      title="上传资料"
      subtitle="课件或习题都可以，上传后会自动归类到对应学科。"
      onClose={() => {
        if (!busy) onClose();
      }}
      size="lg"
    >
      <form className="form" onSubmit={handleSubmit}>
        <div className="form-row form-row--2">
          <label className="field">
            <span className="field__label">资料名称</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="例如：高数第三章 微分中值定理"
              maxLength={120}
              disabled={busy}
              autoFocus
            />
          </label>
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
        </div>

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
                  <small>
                    {item === 'courseware' ? '讲义、笔记、知识点整理' : '题库、真题、专项练习'}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="field__label">
            内容简介 <em>选填</em>
          </span>
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="一句话说明这份资料讲什么，方便之后在分屏里快速找到"
            maxLength={200}
            disabled={busy}
          />
        </label>

        <div className="field">
          <span className="field__label">资料文件</span>
          {file ? (
            <div className="file-selected">
              <span className="file-selected__icon" aria-hidden="true">
                <FileText size={20} />
              </span>
              <div className="file-selected__text">
                <strong>{file.name}</strong>
                <small>{formatBytes(file.size)}</small>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setFile(null);
                  if (inputRef.current) inputRef.current.value = '';
                }}
                disabled={busy}
                aria-label="移除已选文件"
                title="移除文件"
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <label
              className={`dropzone ${dragOver ? 'is-over' : ''}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
            >
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPT}
                className="sr-only"
                onChange={(event) => {
                  chooseFile(event.target.files?.[0] || null);
                  event.target.value = '';
                }}
                disabled={busy}
              />
              <span className="dropzone__icon" aria-hidden="true">
                <UploadCloud size={24} />
              </span>
              <div>
                <strong>点击选择文件，或拖到这里</strong>
                <span>支持 PDF、DOCX、TXT、MD；大文件自动分片上传，单文件上限 1GB</span>
              </div>
            </label>
          )}
          <p className="field__hint">
            PDF 会原样显示在分屏里；Word 会转成排版预览。上传时会读取 PDF 全部页面的文字，供资料助手检索。
          </p>
        </div>

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

        {busy && (
          <div className="form-stage" role="status">
            <LoaderCircle size={15} className="spin" aria-hidden="true" />
            {stage || '正在处理…'}
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? '正在保存…' : '上传并保存'}
            {!busy && <FileUp size={16} aria-hidden="true" />}
          </button>
        </div>
      </form>
    </Modal>
  );
}
