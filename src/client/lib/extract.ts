import DOMPurify from 'dompurify';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedDoc {
  contentText: string;
  previewHtml: string;
}

// 不再限制 PDF 页数：从第 1 页一直提取到最后一页。
// 下面两个值是存储与检索的安全边界（约 400 万字符，远高于一套考研资料的体量），不是页数限制。
const MAX_TEXT = 4_000_000;
const MAX_HTML = 4_000_000;

export type ExtractProgress = (message: string) => void;

export async function extractPdfText(file: File, onProgress?: ExtractProgress): Promise<string> {
  onProgress?.(`正在读取 PDF（${file.name}）…`);
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data });
  const pdf = await loadingTask.promise;
  try {
    const pageCount = pdf.numPages;
    const chunks: string[] = [`# ${file.name.replace(/\.pdf$/i, '')}`];
    let total = 0;
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      if (pageNumber === 1 || pageNumber % 3 === 0 || pageNumber === pageCount) {
        onProgress?.(`正在提取 PDF 文字（第 ${pageNumber} / ${pageCount} 页）…`);
      }
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .map((item: any) => (typeof item.str === 'string' ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (text) {
        chunks.push(`## 第 ${pageNumber} 页\n\n${text}`);
        total += text.length;
      }
      if (total >= MAX_TEXT) break;
    }
    return chunks.join('\n\n').slice(0, MAX_TEXT);
  } finally {
    await pdf.destroy();
  }
}

export async function extractDocx(file: File, onProgress?: ExtractProgress): Promise<ExtractedDoc> {
  onProgress?.('正在解析 Word 文档（排版与文字）…');
  const arrayBuffer = await file.arrayBuffer();
  const htmlResult = await mammoth.convertToHtml({ arrayBuffer });
  onProgress?.('正在整理 Word 文字内容…');
  const rawResult = await mammoth.extractRawText({ arrayBuffer });
  const safeHtml = DOMPurify.sanitize(htmlResult.value || '', {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'link', 'meta'],
    FORBID_ATTR: ['style', 'class', 'id', 'onerror', 'onclick', 'onload'],
  });
  return {
    contentText: (rawResult.value || '').slice(0, MAX_TEXT),
    previewHtml: safeHtml.slice(0, MAX_HTML),
  };
}

export async function extractTextFile(file: File, onProgress?: ExtractProgress): Promise<string> {
  onProgress?.(`正在读取 ${file.name}…`);
  return (await file.text()).slice(0, MAX_TEXT);
}

export async function extractForUpload(file: File, onProgress?: ExtractProgress): Promise<ExtractedDoc> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) {
    return { contentText: await extractPdfText(file, onProgress), previewHtml: '' };
  }
  if (name.endsWith('.docx')) {
    return extractDocx(file, onProgress);
  }
  if (name.endsWith('.txt') || name.endsWith('.md')) {
    return { contentText: await extractTextFile(file, onProgress), previewHtml: '' };
  }
  throw new Error('仅支持 PDF、DOCX、TXT、MD 文件；旧版 .doc 请先另存为 .docx');
}
