import { FileQuestion } from 'lucide-react';
import type { DocumentDetail } from '../../shared/types';
import MarkdownView from './MarkdownView';
import PdfViewer from './PdfViewer';

export function isPdfDoc(doc: Pick<DocumentDetail, 'mime_type' | 'file_name'>): boolean {
  return (
    doc.mime_type === 'application/pdf' ||
    doc.file_name.toLowerCase().endsWith('.pdf')
  );
}

export default function DocView({ detail }: { detail: DocumentDetail }) {
  if (detail.source_kind === 'file' && isPdfDoc(detail)) {
    return (
      <PdfViewer
        src={`/api/documents/${encodeURIComponent(detail.id)}/file`}
        title={detail.title}
      />
    );
  }

  if (detail.preview_html) {
    return (
      <div className="doc-scroll">
        <article
          className="docx-content"
          // HTML is sanitized during upload with DOMPurify before it reaches the server.
          dangerouslySetInnerHTML={{ __html: detail.preview_html }}
        />
      </div>
    );
  }

  if (detail.content_text) {
    return (
      <div className="doc-scroll">
        <article className="paper-doc">
          <MarkdownView content={detail.content_text} />
        </article>
      </div>
    );
  }

  return (
    <div className="doc-state">
      <FileQuestion size={26} aria-hidden="true" />
      <p>这份资料暂时没有可显示的内容。</p>
    </div>
  );
}
