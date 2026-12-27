import { isDocType, isSubject, SUBJECT_LABEL } from './shared/constants';
import { SEED_DOCS, SEED_TODOS } from './shared/seed-data';
import type { ChatReply, ChatSource, DocType, Subject } from './shared/types';

interface Env {
  DB: any;
  KV: any;
  ASSETS: any;
}

// The browser uploads files in chunks, so there is no 20MB per-file limit.
// This is only a sanity bound for a personal study library; storage is chunked in KV.
const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024;
const KV_CHUNK_BYTES = 20 * 1024 * 1024;
// Extracted text and DOCX preview HTML are stored in KV, not in a D1 row.
const MAX_TEXT_CHARS = 4_000_000;
const MAX_HTML_CHARS = 4_000_000;

const META_COLUMNS =
  'id, title, type, subject, description, file_name, mime_type, size, source_kind, has_file, created_at, updated_at';

let initPromise: Promise<void> | null = null;

async function ensureSchema(env: Env): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await env.DB.batch([
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS documents (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          type TEXT NOT NULL,
          subject TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          file_name TEXT NOT NULL DEFAULT '',
          mime_type TEXT NOT NULL DEFAULT '',
          size INTEGER NOT NULL DEFAULT 0,
          source_kind TEXT NOT NULL DEFAULT 'text',
          storage_key TEXT,
          has_file INTEGER NOT NULL DEFAULT 0,
          content_text TEXT NOT NULL DEFAULT '',
          preview_html TEXT NOT NULL DEFAULT '',
          chunk_count INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`),
        env.DB.prepare(
          'CREATE INDEX IF NOT EXISTS idx_documents_type_subject ON documents(type, subject)',
        ),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS todos (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          subject TEXT NOT NULL DEFAULT '',
          due_date TEXT NOT NULL,
          done INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          completed_at TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0
        )`),
        env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_todos_due_date ON todos(due_date)'),
      ]);

      // Migrate databases created before chunked uploads were introduced.
      const columns = await env.DB.prepare('PRAGMA table_info(documents)').all();
      if (!(columns.results || []).some((column: any) => column.name === 'chunk_count')) {
        await env.DB.prepare(
          'ALTER TABLE documents ADD COLUMN chunk_count INTEGER NOT NULL DEFAULT 1',
        ).run();
      }

      // 待办支持手动排序：旧数据库补上 sort_order 列，并按原来的展示顺序初始化。
      const todoColumns = await env.DB.prepare('PRAGMA table_info(todos)').all();
      if (!(todoColumns.results || []).some((column: any) => column.name === 'sort_order')) {
        await env.DB.prepare(
          'ALTER TABLE todos ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0',
        ).run();
        const oldTodos = await env.DB.prepare(
          'SELECT id, due_date FROM todos ORDER BY due_date ASC, done ASC, created_at ASC, rowid ASC',
        ).all();
        const counters = new Map<string, number>();
        const statements = (oldTodos.results || []).map((row: any) => {
          const position = (counters.get(row.due_date) || 0) + 10;
          counters.set(row.due_date, position);
          return env.DB.prepare('UPDATE todos SET sort_order = ? WHERE id = ?').bind(position, row.id);
        });
        for (let i = 0; i < statements.length; i += 100) {
          await env.DB.batch(statements.slice(i, i + 100));
        }
      }

      const existing = await env.DB.prepare('SELECT COUNT(*) AS count FROM documents').first();
      if (!existing || Number(existing.count) === 0) {
        const now = Date.now();
        const statements = SEED_DOCS.map((doc, index) => {
          const stamp = new Date(now - index * 5 * 3600 * 1000).toISOString();
          return env.DB.prepare(
            `INSERT OR IGNORE INTO documents
              (id, title, type, subject, description, file_name, mime_type, size, source_kind, storage_key, has_file, content_text, preview_html, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'text', NULL, 0, ?, '', ?, ?)`,
          ).bind(
            doc.id,
            doc.title,
            doc.type,
            doc.subject,
            doc.description,
            `${doc.title}.md`,
            'text/markdown',
            new TextEncoder().encode(doc.content_text).byteLength,
            doc.content_text,
            stamp,
            stamp,
          );
        });
        statements.push(
          env.DB.prepare(
            `INSERT OR IGNORE INTO todos (id, title, subject, due_date, done, created_at, sort_order)
             SELECT 'seed-todo-' || CAST(? AS TEXT), ?, ?, ?, 0, ?, ?
             WHERE NOT EXISTS (SELECT 1 FROM todos)`,
          ).bind(1, SEED_TODOS[0].title, SEED_TODOS[0].subject, todayUTC(), new Date().toISOString(), 10),
        );
        await env.DB.batch(statements);
      } else {
        const todoCount = await env.DB.prepare('SELECT COUNT(*) AS count FROM todos').first();
        if (!todoCount || Number(todoCount.count) === 0) {
          const nowIso = new Date().toISOString();
          await env.DB.batch(
            SEED_TODOS.map((todo, index) =>
              env.DB.prepare(
                'INSERT OR IGNORE INTO todos (id, title, subject, due_date, done, created_at, sort_order) VALUES (?, ?, ?, ?, 0, ?, ?)',
              ).bind(`seed-todo-${index + 1}`, todo.title, todo.subject, todayUTC(), nowIso, (index + 1) * 10),
            ),
          );
        }
      }
    })().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function error(message: string, status = 400): Response {
  return json({ error: message }, status);
}

function extOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function mimeFor(fileName: string, fallback = ''): string {
  const ext = extOf(fileName);
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (ext === 'txt') return 'text/plain; charset=utf-8';
  if (ext === 'md') return 'text/markdown; charset=utf-8';
  return fallback || 'application/octet-stream';
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

/* ----------------------------- 分片文件存储 ----------------------------- */

const UPLOAD_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'txt', 'md'];

function isUploadId(value: unknown): value is string {
  return typeof value === 'string' && UPLOAD_ID_RE.test(value);
}

/** 清理浏览器可能带上的路径，只保留文件名本身。 */
function safeFileName(value: unknown): string {
  return cleanText(value, 255).trim().split(/[\\/]/).pop() || '';
}

async function listKvKeys(env: Env, prefix: string): Promise<string[]> {
  const names: string[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page: any = await env.KV.list({ prefix, cursor, limit: 1000 });
    for (const key of page.keys || []) names.push(String(key.name));
    if (page.list_complete || !page.cursor) break;
    cursor = page.cursor;
  }
  return names;
}

async function deleteKvPrefix(env: Env, prefix: string): Promise<void> {
  const names = await listKvKeys(env, prefix);
  for (const name of names) {
    await env.KV.delete(name);
  }
}

/** 删除一份资料对应的全部 KV 对象：旧版单值、分片、提取文字与预览。 */
async function deleteStoredObject(env: Env, storageKey: string): Promise<void> {
  await env.KV.delete(storageKey);
  await deleteKvPrefix(env, `${storageKey}/part/`);
  await env.KV.delete(`${storageKey}/text`);
  await env.KV.delete(`${storageKey}/preview`);
  await env.KV.delete(`${storageKey}/meta`);
}

async function handleUploads(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method;

  if (url.pathname === '/api/uploads/init' && method === 'POST') {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return error('请求内容格式不正确');
    }
    const fileName = safeFileName(body.file_name);
    const ext = extOf(fileName);
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return error('仅支持 PDF、DOCX、TXT、MD 文件；旧版 .doc 请先另存为 .docx', 415);
    }
    const size = Number(body.size);
    if (!Number.isSafeInteger(size) || size <= 0) return error('文件内容为空或大小不正确');
    if (size > MAX_UPLOAD_BYTES) {
      return error(`单个文件不能超过 ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024 / 1024)}GB`, 413);
    }
    const uploadId = crypto.randomUUID();
    const chunkCount = Math.ceil(size / KV_CHUNK_BYTES);
    const meta = {
      uploadId,
      file_name: fileName,
      mime_type: mimeFor(fileName),
      size,
      chunkCount,
      createdAt: Date.now(),
    };
    // 未完成的上传会话一天后自动过期，避免长期占用存储。
    await env.KV.put(`uploads/${uploadId}/meta`, JSON.stringify(meta), { expirationTtl: 86400 });
    return json({ uploadId, chunkSize: KV_CHUNK_BYTES, chunkCount });
  }

  const sessionMatch = url.pathname.match(/^\/api\/uploads\/([^/]+)$/);
  if (sessionMatch && method === 'DELETE') {
    const uploadId = decodeURIComponent(sessionMatch[1]);
    if (!isUploadId(uploadId)) return error('上传会话无效', 404);
    await deleteStoredObject(env, `uploads/${uploadId}`);
    return json({ ok: true });
  }

  const partMatch = url.pathname.match(/^\/api\/uploads\/([^/]+)\/parts\/(\d+)$/);
  if (partMatch && method === 'PUT') {
    const uploadId = decodeURIComponent(partMatch[1]);
    if (!isUploadId(uploadId)) return error('上传会话无效，请重新选择文件上传', 404);
    const metaRaw = await env.KV.get(`uploads/${uploadId}/meta`);
    if (!metaRaw) return error('上传会话已过期，请重新选择文件上传', 404);
    let meta: any;
    try {
      meta = JSON.parse(metaRaw);
    } catch {
      return error('上传会话无效，请重新选择文件上传', 404);
    }
    const size = Number(meta.size);
    const chunkCount = Math.ceil(size / KV_CHUNK_BYTES);
    const index = Number(partMatch[2]);
    if (!Number.isInteger(index) || index < 0 || index >= chunkCount) {
      return error('文件分片序号不正确');
    }
    const expected = index === chunkCount - 1 ? size - index * KV_CHUNK_BYTES : KV_CHUNK_BYTES;
    const declared = Number(request.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > 0 && declared !== expected) {
      return error('文件分片大小不正确，请重新上传', 400);
    }
    let buffer: ArrayBuffer;
    try {
      buffer = await request.arrayBuffer();
    } catch {
      return error('文件分片读取失败，请重试', 400);
    }
    if (buffer.byteLength !== expected) {
      return error('文件分片不完整，请重新上传', 400);
    }
    await env.KV.put(`uploads/${uploadId}/part/${index}`, buffer);
    return json({ ok: true, index, received: buffer.byteLength });
  }

  return error('接口不存在', 404);
}

async function handleDocuments(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method;
  const docMatch = url.pathname.match(/^\/api\/documents\/([^/]+)$/);
  const fileMatch = url.pathname.match(/^\/api\/documents\/([^/]+)\/file$/);

  // 批量删除：逐份清理 KV 中的文件/提取文字/预览，再一起移除数据库记录。
  if (url.pathname === '/api/documents/batch-delete' && method === 'POST') {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return error('请求内容格式不正确');
    }
    const rawIds = Array.isArray(body?.ids) ? body.ids : [];
    const ids = Array.from(
      new Set(rawIds.filter((value: unknown): value is string => typeof value === 'string' && value !== '')),
    );
    if (ids.length === 0) return error('请先选择要删除的资料');
    if (ids.length > 500) return error('一次最多删除 500 份资料');
    const rows: any[] = [];
    for (let i = 0; i < ids.length; i += 50) {
      const chunk = ids.slice(i, i + 50);
      const placeholders = chunk.map(() => '?').join(', ');
      const result = await env.DB.prepare(
        `SELECT id, storage_key FROM documents WHERE id IN (${placeholders})`,
      )
        .bind(...chunk)
        .all();
      rows.push(...(result.results || []));
    }
    const deletedIds: string[] = [];
    let failed = 0;
    for (const row of rows) {
      try {
        if (row.storage_key) await deleteStoredObject(env, row.storage_key);
        deletedIds.push(row.id);
      } catch (err) {
        console.error('batch delete cleanup failed', row.id, err);
        failed += 1;
      }
    }
    for (let i = 0; i < deletedIds.length; i += 50) {
      const chunk = deletedIds.slice(i, i + 50);
      const placeholders = chunk.map(() => '?').join(', ');
      await env.DB.prepare(`DELETE FROM documents WHERE id IN (${placeholders})`)
        .bind(...chunk)
        .run();
    }
    if (deletedIds.length === 0 && rows.length > 0) {
      return error('删除失败，请稍后重试', 500);
    }
    return json({ ok: true, deleted: deletedIds.length, failed });
  }

  if (fileMatch && method === 'GET') {
    const id = decodeURIComponent(fileMatch[1]);
    const doc = await env.DB.prepare(
      'SELECT id, title, file_name, mime_type, size, storage_key, chunk_count, has_file FROM documents WHERE id = ?',
    )
      .bind(id)
      .first();
    if (!doc || !doc.has_file || !doc.storage_key) return error('该资料没有可预览的文件', 404);

    const prefix = `${doc.storage_key}/part/`;
    const partKeys = new Map<number, string>();
    for (const name of await listKvKeys(env, prefix)) {
      const suffix = name.slice(prefix.length);
      if (/^\d+$/.test(suffix)) partKeys.set(Number(suffix), name);
    }

    let body: ReadableStream<Uint8Array>;
    if (partKeys.size > 0) {
      const chunkCount = Math.max(1, Number(doc.chunk_count) || 1);
      for (let index = 0; index < chunkCount; index += 1) {
        if (!partKeys.has(index)) return error('文件分片不完整，请重新上传', 404);
      }
      let currentIndex = 0;
      let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
      body = new ReadableStream<Uint8Array>({
        async pull(controller) {
          try {
            for (;;) {
              if (!reader) {
                if (currentIndex >= chunkCount) {
                  controller.close();
                  return;
                }
                const part: any = await env.KV.get(partKeys.get(currentIndex)!, { type: 'stream' });
                if (!part) {
                  controller.error(new Error('missing file part'));
                  return;
                }
                reader = (part as ReadableStream<Uint8Array>).getReader();
              }
              const { done, value } = await reader.read();
              if (done) {
                reader = null;
                currentIndex += 1;
                continue;
              }
              if (value && value.byteLength > 0) {
                controller.enqueue(value);
                return;
              }
            }
          } catch (err) {
            controller.error(err);
          }
        },
        async cancel(reason) {
          if (reader) {
            try {
              await reader.cancel(reason);
            } catch {
              /* ignore cancel failure */
            }
          }
        },
      });
    } else {
      // 旧版单值存储（引入分片之前上传的文件）。
      const single: any = await env.KV.get(doc.storage_key, { type: 'stream' });
      if (!single) return error('文件已不在存储中，请重新上传', 404);
      if (single instanceof ReadableStream) {
        body = single as ReadableStream<Uint8Array>;
      } else {
        body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new Uint8Array(single));
            controller.close();
          },
        });
      }
    }

    const encoded = encodeURIComponent(doc.file_name || `${doc.title}.pdf`);
    const headers: Record<string, string> = {
      'content-type': doc.mime_type || 'application/octet-stream',
      'content-disposition': `inline; filename="document"; filename*=UTF-8''${encoded}`,
      'cache-control': 'private, max-age=600',
      'x-content-type-options': 'nosniff',
      'accept-ranges': 'none',
    };
    const size = Number(doc.size);
    if (Number.isSafeInteger(size) && size > 0) headers['content-length'] = String(size);
    return new Response(body, { headers });
  }

  if (docMatch && method === 'GET') {
    const id = decodeURIComponent(docMatch[1]);
    const doc = await env.DB.prepare('SELECT * FROM documents WHERE id = ?').bind(id).first();
    if (!doc) return error('资料不存在', 404);
    const { storage_key: storageKey, ...safe } = doc;
    if (storageKey) {
      const isPdfFile =
        doc.mime_type === 'application/pdf' || extOf(String(doc.file_name || '')) === 'pdf';
      // 大段提取文字与 Word 预览 HTML 平时放在 KV，按需读取，避免把 PDF 文字塞进详情响应。
      if (!isPdfFile && !safe.preview_html) {
        const preview = await env.KV.get(`${storageKey}/preview`);
        if (preview) safe.preview_html = preview;
      }
      if (!isPdfFile && !safe.preview_html && !safe.content_text) {
        const text = await env.KV.get(`${storageKey}/text`);
        if (text) safe.content_text = text;
      }
    }
    return json(safe);
  }

  if (docMatch && method === 'PUT') {
    const id = decodeURIComponent(docMatch[1]);
    const existing = await env.DB.prepare('SELECT * FROM documents WHERE id = ?').bind(id).first();
    if (!existing) return error('资料不存在', 404);
    let body: any;
    try {
      body = await request.json();
    } catch {
      return error('请求内容格式不正确');
    }
    const title = cleanText(body.title ?? existing.title, 120).trim();
    const type = body.type ?? existing.type;
    const subject = body.subject ?? existing.subject;
    const description = cleanText(body.description ?? existing.description, 400).trim();
    if (!title) return error('请填写资料名称');
    if (!isDocType(type) || !isSubject(subject)) return error('资料分类不正确');
    const now = new Date().toISOString();
    await env.DB.prepare(
      'UPDATE documents SET title = ?, type = ?, subject = ?, description = ?, updated_at = ? WHERE id = ?',
    )
      .bind(title, type, subject, description, now, id)
      .run();
    const updated = await env.DB.prepare(
      `SELECT ${META_COLUMNS} FROM documents WHERE id = ?`,
    )
      .bind(id)
      .first();
    return json(updated);
  }

  if (docMatch && method === 'DELETE') {
    const id = decodeURIComponent(docMatch[1]);
    const existing = await env.DB.prepare('SELECT id, storage_key FROM documents WHERE id = ?')
      .bind(id)
      .first();
    if (!existing) return error('资料不存在', 404);
    if (existing.storage_key) {
      await deleteStoredObject(env, existing.storage_key);
    }
    await env.DB.prepare('DELETE FROM documents WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  if (url.pathname === '/api/documents' && method === 'GET') {
    const type = url.searchParams.get('type');
    const subject = url.searchParams.get('subject');
    const clauses: string[] = [];
    const bindings: unknown[] = [];
    if (type) {
      if (!isDocType(type)) return error('资料类型不正确');
      clauses.push('type = ?');
      bindings.push(type);
    }
    if (subject) {
      if (!isSubject(subject)) return error('学科不正确');
      clauses.push('subject = ?');
      bindings.push(subject);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const stmt = env.DB.prepare(
      `SELECT ${META_COLUMNS} FROM documents ${where} ORDER BY updated_at DESC, created_at DESC`,
    );
    const result = await (bindings.length ? stmt.bind(...bindings) : stmt).all();
    return json({ documents: result.results || [] });
  }

  if (url.pathname === '/api/documents' && method === 'POST') {
    const contentType = request.headers.get('content-type') || '';
    const id = crypto.randomUUID();
    let title = '';
    let type = '';
    let subject = '';
    let description = '';
    let contentText = '';
    let previewHtml = '';
    let fileName = '';
    let mimeType = '';
    let size = 0;
    let storageKey: string | null = null;
    let chunkCount = 1;
    let sourceKind: 'file' | 'text' = 'text';
    let uploadId: string | null = null;
    let legacyFile: ArrayBuffer | null = null;

    if (contentType.includes('multipart/form-data')) {
      // 兼容旧版 multipart 上传：只接受能放进单个 KV 值的文件；更大的文件由前端走分片上传。
      let form: FormData;
      try {
        form = await request.formData();
      } catch {
        return error('上传内容解析失败，请重试');
      }
      title = cleanText(form.get('title'), 120).trim();
      type = String(form.get('type') || '');
      subject = String(form.get('subject') || '');
      description = cleanText(form.get('description'), 400).trim();
      contentText = cleanText(form.get('content_text'), MAX_TEXT_CHARS);
      previewHtml = cleanText(form.get('preview_html'), MAX_HTML_CHARS);
      const file = form.get('file');
      if (file && typeof file !== 'string') {
        const fileObj = file as File;
        const ext = extOf(fileObj.name || '');
        if (!ALLOWED_EXTENSIONS.includes(ext)) {
          return error('仅支持 PDF、DOCX、TXT、MD 文件；旧版 .doc 请先另存为 .docx', 415);
        }
        if (fileObj.size === 0) return error('文件内容为空');
        if (fileObj.size > KV_CHUNK_BYTES) {
          return error('超过 20MB 的文件请使用分片上传流程', 413);
        }
        fileName = safeFileName(fileObj.name) || `${title}.${ext}`;
        mimeType = mimeFor(fileName, fileObj.type);
        size = fileObj.size;
        legacyFile = await fileObj.arrayBuffer();
        storageKey = `docs/${id}`;
        chunkCount = 1;
        sourceKind = 'file';
        if (!contentText && (ext === 'txt' || ext === 'md')) {
          contentText = cleanText(new TextDecoder().decode(legacyFile), MAX_TEXT_CHARS);
        }
      }
    } else {
      let body: any;
      try {
        body = await request.json();
      } catch {
        return error('请求内容格式不正确');
      }
      title = cleanText(body.title, 120).trim();
      type = String(body.type || '');
      subject = String(body.subject || '');
      description = cleanText(body.description, 400).trim();
      contentText = cleanText(body.content_text, MAX_TEXT_CHARS);
      previewHtml = cleanText(body.preview_html, MAX_HTML_CHARS);

      if (body.uploadId !== undefined && body.uploadId !== null && body.uploadId !== '') {
        if (!isUploadId(body.uploadId)) return error('上传会话无效，请重新选择文件上传');
        const metaRaw = await env.KV.get(`uploads/${body.uploadId}/meta`);
        if (!metaRaw) return error('上传会话已过期，请重新选择文件上传', 404);
        let meta: any;
        try {
          meta = JSON.parse(metaRaw);
        } catch {
          return error('上传会话无效，请重新选择文件上传', 404);
        }
        const metaName = safeFileName(meta.file_name);
        const ext = extOf(metaName);
        if (!ALLOWED_EXTENSIONS.includes(ext)) {
          return error('仅支持 PDF、DOCX、TXT、MD 文件；旧版 .doc 请先另存为 .docx', 415);
        }
        const metaSize = Number(meta.size);
        if (!Number.isSafeInteger(metaSize) || metaSize <= 0 || metaSize > MAX_UPLOAD_BYTES) {
          return error('文件大小不正确，请重新选择文件上传');
        }
        uploadId = body.uploadId;
        fileName = metaName;
        mimeType = mimeFor(metaName);
        size = metaSize;
        chunkCount = Math.ceil(size / KV_CHUNK_BYTES);
        storageKey = `uploads/${uploadId}`;
        sourceKind = 'file';
      } else {
        fileName = `${title || '未命名资料'}.md`;
        mimeType = 'text/markdown';
        size = new TextEncoder().encode(contentText).byteLength;
        sourceKind = 'text';
      }
    }

    if (!title) return error('请填写资料名称');
    if (!isDocType(type) || !isSubject(subject)) return error('请选择资料类型和学科');
    if (sourceKind === 'text' && size === 0) return error('没有可保存的资料内容');

    if (uploadId && storageKey) {
      const prefix = `${storageKey}/part/`;
      const uploaded = new Set<number>();
      for (const name of await listKvKeys(env, prefix)) {
        const suffix = name.slice(prefix.length);
        if (/^\d+$/.test(suffix)) uploaded.add(Number(suffix));
      }
      let missing = 0;
      for (let index = 0; index < chunkCount; index += 1) {
        if (!uploaded.has(index)) missing += 1;
      }
      if (missing > 0) {
        return error(`文件分片还不完整（缺少 ${missing} 个），请重新选择文件上传`, 409);
      }
    }

    const now = new Date().toISOString();
    const storesTextInKv = !!storageKey && (!!legacyFile || !!uploadId);
    try {
      if (storageKey && legacyFile) {
        await env.KV.put(`${storageKey}/part/0`, legacyFile);
      }
      if (storesTextInKv && storageKey) {
        if (contentText) await env.KV.put(`${storageKey}/text`, contentText);
        if (previewHtml) await env.KV.put(`${storageKey}/preview`, previewHtml);
      }
      await env.DB.prepare(
        `INSERT INTO documents
          (id, title, type, subject, description, file_name, mime_type, size, source_kind, storage_key, has_file, content_text, preview_html, chunk_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          id,
          title,
          type,
          subject,
          description,
          fileName,
          mimeType,
          size,
          sourceKind,
          storageKey,
          storageKey ? 1 : 0,
          storesTextInKv ? '' : contentText,
          storesTextInKv ? '' : previewHtml,
          chunkCount,
          now,
          now,
        )
        .run();
    } catch (err) {
      if (storageKey) {
        try {
          await deleteStoredObject(env, storageKey);
        } catch {
          /* ignore rollback failure */
        }
      }
      return error('保存资料失败，请稍后重试', 500);
    }
    if (uploadId) {
      try {
        // 资料已入库，上传会话元数据不再需要；文件分片保留为正式存储。
        await env.KV.delete(`uploads/${uploadId}/meta`);
      } catch {
        /* ignore cleanup failure */
      }
    }
    const created = await env.DB.prepare(
      `SELECT ${META_COLUMNS} FROM documents WHERE id = ?`,
    )
      .bind(id)
      .first();
    return json(created, 201);
  }

  return error('接口不存在', 404);
}

async function handleTodos(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method;
  const todoMatch = url.pathname.match(/^\/api\/todos\/([^/]+)$/);

  if (url.pathname === '/api/todos/reorder' && method === 'PATCH') {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return error('请求内容格式不正确');
    }
    const rawIds = Array.isArray(body?.ids) ? body.ids : [];
    const ids = Array.from(
      new Set(rawIds.filter((value: unknown): value is string => typeof value === 'string' && value !== '')),
    );
    if (ids.length === 0) return error('待办列表为空，无法调整顺序');
    if (ids.length > 500) return error('一次最多调整 500 条待办');
    if (ids.length !== rawIds.length) return error('待办顺序数据不正确');
    const found = new Map<string, string>();
    for (let i = 0; i < ids.length; i += 50) {
      const chunk = ids.slice(i, i + 50);
      const placeholders = chunk.map(() => '?').join(', ');
      const result = await env.DB.prepare(
        `SELECT id, due_date FROM todos WHERE id IN (${placeholders})`,
      )
        .bind(...chunk)
        .all();
      for (const row of result.results || []) found.set(row.id, row.due_date);
    }
    if (found.size !== ids.length) return error('待办列表已变化，请刷新后重试', 409);
    if (new Set(found.values()).size !== 1) return error('只能调整同一天的待办顺序');
    await env.DB.batch(
      ids.map((id, index) =>
        env.DB.prepare('UPDATE todos SET sort_order = ? WHERE id = ?').bind((index + 1) * 10, id),
      ),
    );
    return json({ ok: true });
  }

  if (url.pathname === '/api/todos' && method === 'GET') {
    const date = url.searchParams.get('date') || todayUTC();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return error('日期格式不正确');
    const result = await env.DB.prepare(
      'SELECT * FROM todos WHERE due_date = ? ORDER BY sort_order ASC, created_at ASC, rowid ASC',
    )
      .bind(date)
      .all();
    return json({ todos: result.results || [] });
  }

  if (url.pathname === '/api/todos' && method === 'POST') {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return error('请求内容格式不正确');
    }
    const title = cleanText(body.title, 160).trim();
    const subject = body.subject ? String(body.subject) : '';
    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.due_date || ''))
      ? String(body.due_date)
      : todayUTC();
    if (!title) return error('写下今天要完成的事');
    if (subject && !isSubject(subject)) return error('学科不正确');
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO todos (id, title, subject, due_date, done, created_at, sort_order)
       VALUES (?, ?, ?, ?, 0, ?, COALESCE((SELECT MAX(sort_order) FROM todos WHERE due_date = ?), 0) + 10)`,
    )
      .bind(id, title, subject, dueDate, now, dueDate)
      .run();
    const created = await env.DB.prepare('SELECT * FROM todos WHERE id = ?').bind(id).first();
    return json(created, 201);
  }

  if (todoMatch && method === 'PATCH') {
    const id = decodeURIComponent(todoMatch[1]);
    const existing = await env.DB.prepare('SELECT * FROM todos WHERE id = ?').bind(id).first();
    if (!existing) return error('待办不存在', 404);
    let body: any;
    try {
      body = await request.json();
    } catch {
      return error('请求内容格式不正确');
    }
    const title =
      body.title !== undefined ? cleanText(body.title, 160).trim() : existing.title;
    if (!title) return error('待办内容不能为空');
    const subject = body.subject !== undefined ? String(body.subject || '') : existing.subject;
    if (subject && !isSubject(subject)) return error('学科不正确');
    const done = body.done !== undefined ? (body.done ? 1 : 0) : existing.done;
    const completedAt =
      done === 1 ? existing.completed_at || new Date().toISOString() : null;
    await env.DB.prepare(
      'UPDATE todos SET title = ?, subject = ?, done = ?, completed_at = ? WHERE id = ?',
    )
      .bind(title, subject, done, completedAt, id)
      .run();
    const updated = await env.DB.prepare('SELECT * FROM todos WHERE id = ?').bind(id).first();
    return json(updated);
  }

  if (todoMatch && method === 'DELETE') {
    const id = decodeURIComponent(todoMatch[1]);
    const res = await env.DB.prepare('DELETE FROM todos WHERE id = ?').bind(id).run();
    if (!res.meta || Number(res.meta.changes) === 0) return error('待办不存在', 404);
    return json({ ok: true });
  }

  return error('接口不存在', 404);
}

async function handleStats(env: Env): Promise<Response> {
  const grouped = await env.DB.prepare(
    `SELECT subject, type, COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes
     FROM documents GROUP BY subject, type`,
  ).all();
  const bySubjectMap: Record<Subject, { courseware: number; exercise: number; bytes: number }> = {
    math: { courseware: 0, exercise: 0, bytes: 0 },
    english: { courseware: 0, exercise: 0, bytes: 0 },
    politics: { courseware: 0, exercise: 0, bytes: 0 },
    major: { courseware: 0, exercise: 0, bytes: 0 },
  };
  for (const row of grouped.results || []) {
    const subject = row.subject as Subject;
    const type = row.type as DocType;
    if (!bySubjectMap[subject] || !isDocType(type)) continue;
    bySubjectMap[subject][type] = Number(row.count) || 0;
    bySubjectMap[subject].bytes += Number(row.bytes) || 0;
  }
  const bySubject = (Object.keys(bySubjectMap) as Subject[]).map((subject) => {
    const item = bySubjectMap[subject];
    return {
      subject,
      courseware: item.courseware,
      exercise: item.exercise,
      total: item.courseware + item.exercise,
      bytes: item.bytes,
    };
  });
  const totalDocs = bySubject.reduce((sum, item) => sum + item.total, 0);
  const totalCourseware = bySubject.reduce((sum, item) => sum + item.courseware, 0);
  const totalExercise = bySubject.reduce((sum, item) => sum + item.exercise, 0);
  const totalBytes = bySubject.reduce((sum, item) => sum + item.bytes, 0);
  const week = await env.DB.prepare(
    `SELECT COUNT(*) AS count FROM documents WHERE julianday(created_at) >= julianday('now', '-7 days')`,
  ).first();
  return json({
    totalDocs,
    totalCourseware,
    totalExercise,
    totalBytes,
    bySubject,
    thisWeekAdded: Number(week?.count) || 0,
  });
}

/* ----------------------------- 资料问答（本地检索） ----------------------------- */

const STOP_WORDS = new Set([
  '什么', '怎么', '如何', '哪些', '这个', '那个', '可以', '一下', '我们', '资料', '当前',
  '这份', '请问', '告诉', '帮我', '是否', '以及', '还是', '或者', '一个', '为什么', '为何',
  '有没', '没有', '关于', '怎样', '多少', '哪里', '哪个', '其中', '然后', '如果', '那么',
]);

function stripMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanQuestion(question: string): string {
  return question
    .toLowerCase()
    .replace(/[，。？！、；：""''（）()\[\]{}《》<>]/g, ' ')
    .replace(/^(请问一下|请问|请帮我|帮我|帮忙|什么是|什么叫|怎么理解|如何理解|解释一下|介绍一下|说说)/, '')
    .replace(/(是什么意思|是什么|有哪些|怎么样|怎么|如何|吗|呢|呀|啊)\s*$/g, '')
    .trim();
}

function tokenize(question: string): { tokens: string[]; weights: Record<string, number> } {
  const cleaned = cleanQuestion(question);
  const weights: Record<string, number> = {};
  const add = (token: string, weight: number) => {
    if (!token || STOP_WORDS.has(token)) return;
    weights[token] = Math.max(weights[token] || 0, weight);
  };
  const latin = cleaned.match(/[a-z][a-z0-9_+-]{1,}/g) || [];
  for (const word of latin) add(word, 2.4);
  const chineseRuns = cleaned.match(/[\u4e00-\u9fff]{2,}/g) || [];
  for (const run of chineseRuns) {
    if (run.length <= 5) add(run, 3);
    for (let i = 0; i < run.length - 1; i += 1) {
      add(run.slice(i, i + 2), 2);
    }
    if (run.length >= 3) {
      for (let i = 0; i < run.length - 2; i += 1) {
        add(run.slice(i, i + 3), 2.5);
      }
    }
  }
  return { tokens: Object.keys(weights), weights };
}

function splitUnits(content: string): string[] {
  const units: string[] = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = stripMarkdown(rawLine);
    if (line.length < 4) continue;
    if (line.length <= 110) {
      units.push(line);
      continue;
    }
    const parts = line.split(/(?<=[。！？；])/);
    let buffer = '';
    for (const part of parts) {
      if ((buffer + part).length > 110 && buffer) {
        units.push(buffer.trim());
        buffer = part;
      } else {
        buffer += part;
      }
    }
    if (buffer.trim()) units.push(buffer.trim());
  }
  return units;
}

function shorten(text: string, max = 150): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function detectOutlineIntent(question: string): boolean {
  const q = question.replace(/\s/g, '');
  const wants =
    /(总结|概括|梳理|大纲|框架|重点|主要内容|讲了什么|讲什么|要点|知识结构|主要讲)/.test(q);
  if (!wants) return false;
  const remainder = q
    .replace(/(请|帮我|帮忙|一下|这份|当前|这些|所选|分屏|资料|文件|的|请总结|总结|概括|梳理|大纲|框架|重点|主要内容|讲了什么|讲什么|要点|知识结构|主要讲|有哪些|是什么|内容)/g, '')
    .trim();
  // 如果问题里仍有明确的知识点关键词，就按关键词检索而不是直接给大纲
  return remainder.length < 2;
}

function buildOutline(docs: any[]): ChatReply {
  const bullets: string[] = [];
  const sources: ChatSource[] = [];
  for (const doc of docs) {
    const headings: string[] = [];
    for (const rawLine of String(doc.content_text || '').split(/\r?\n/)) {
      const headingMatch = rawLine.match(/^\s*#{1,4}\s+(.+)$/);
      if (headingMatch) {
        const heading = stripMarkdown(headingMatch[1]);
        if (heading && !/^(题目|解析|答案要点|参考答案|答案与解析)$/.test(heading)) {
          headings.push(heading);
        }
      }
      if (headings.length >= 5) break;
    }
    let summary = '';
    if (headings.length === 0) {
      const units = splitUnits(doc.content_text || '').slice(0, 2);
      summary = units.join(' ');
    }
    const text = headings.length
      ? `${doc.title}：${headings.join('；')}`
      : `${doc.title}：${shorten(summary, 120)}`;
    bullets.push(text);
    sources.push({
      docId: doc.id,
      title: doc.title,
      subject: doc.subject,
      type: doc.type,
      snippet: shorten(summary || headings.join('；'), 120),
      score: 1,
    });
  }
  return {
    answer: `当前分屏里有 ${docs.length} 份资料，下面的知识骨架可以帮你快速定位。想看某一部分的细节，可以直接问具体知识点。`,
    bullets,
    sources,
    mode: 'outline',
  };
}

function buildRetrieval(question: string, docs: any[]): ChatReply {
  const { tokens, weights } = tokenize(question);
  if (tokens.length === 0) {
    return buildOutline(docs);
  }
  interface Candidate {
    doc: any;
    text: string;
    score: number;
  }
  const candidates: Candidate[] = [];
  for (const doc of docs) {
    const title = String(doc.title || '').toLowerCase();
    const titleBonus = tokens.reduce((sum, token) => (title.includes(token) ? sum + weights[token] * 0.8 : sum), 0);
    const units = splitUnits(doc.content_text || '');
    let docAdded = 0;
    const scored: Candidate[] = [];
    for (const unit of units) {
      const lower = unit.toLowerCase();
      let hits = 0;
      let score = titleBonus;
      for (const token of tokens) {
        if (lower.includes(token)) {
          hits += 1;
          score += weights[token] * (1 + Math.min(token.length, 4) * 0.12);
        }
      }
      if (hits === 0) continue;
      // 多个不同关键词同时命中更可信；轻微惩罚超长段落
      score *= 1 + Math.min(hits - 1, 3) * 0.18;
      if (unit.length > 90) score *= 0.86;
      scored.push({ doc, text: unit, score });
    }
    scored.sort((a, b) => b.score - a.score);
    for (const item of scored) {
      if (docAdded >= 2) break;
      if (candidates.length > 0 && item.score < candidates[0].score * 0.18) break;
      candidates.push(item);
      docAdded += 1;
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const top = candidates.slice(0, 4);
  if (top.length === 0) {
    return {
      answer: `没有在当前分屏资料里找到与“${shorten(question, 40)}”直接相关的内容。可以换一个资料中出现的具体术语，或把对应学科的资料加入分屏后再问。`,
      bullets: [],
      sources: [],
      mode: 'none',
    };
  }
  const bullets: string[] = [];
  const sources: ChatSource[] = [];
  const seenSources = new Set<string>();
  for (const item of top) {
    const sentence = shorten(item.text, 170);
    bullets.push(`《${item.doc.title}》｜${sentence}`);
    if (!seenSources.has(item.doc.id)) {
      seenSources.add(item.doc.id);
      sources.push({
        docId: item.doc.id,
        title: item.doc.title,
        subject: item.doc.subject,
        type: item.doc.type,
        snippet: sentence,
        score: Math.round(item.score * 100) / 100,
      });
    }
  }
  return {
    answer: `在当前 ${docs.length} 份资料里找到 ${top.length} 处相关内容。下面是要点，可以对照右侧出处回到分屏原文核对。`,
    bullets,
    sources,
    mode: 'retrieval',
  };
}

async function handleChat(request: Request, env: Env): Promise<Response> {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return error('请求内容格式不正确');
  }
  const question = cleanText(body.question, 500).trim();
  if (!question) return error('请输入你的问题');
  const docIds = Array.isArray(body.docIds)
    ? Array.from(new Set(body.docIds.filter((id: unknown) => typeof id === 'string'))).slice(0, 8)
    : [];
  if (docIds.length === 0) {
    return json({
      answer: '先在上方分屏里选择至少一份资料，我会结合当前分屏内容帮你梳理和查找。',
      bullets: [],
      sources: [],
      mode: 'none',
    } satisfies ChatReply);
  }
  const placeholders = docIds.map(() => '?').join(', ');
  const result = await env.DB.prepare(
    `SELECT id, title, type, subject, content_text, storage_key FROM documents WHERE id IN (${placeholders})`,
  )
    .bind(...docIds)
    .all();
  // 上传资料的提取文字存放在 KV 中，这里按需补全后再做本地检索。
  const hydrated = await Promise.all(
    (result.results || []).map(async (doc: any) => {
      let text = String(doc.content_text || '');
      if (!text.trim() && doc.storage_key) {
        try {
          const stored = await env.KV.get(`${doc.storage_key}/text`);
          if (stored) text = String(stored);
        } catch {
          /* treat as no text */
        }
      }
      return { ...doc, content_text: text };
    }),
  );
  const docs = hydrated.filter((doc: any) => String(doc.content_text || '').trim());
  if (docs.length === 0) {
    return json({
      answer: '当前分屏里的资料暂时没有可供检索的文字内容。PDF 和 Word 资料需要先上传并完成文字提取；你也可以问与文档标题相关的问题。',
      bullets: [],
      sources: [],
      mode: 'none',
    } satisfies ChatReply);
  }
  const reply = detectOutlineIntent(question)
    ? buildOutline(docs)
    : buildRetrieval(question, docs);
  return json(reply);
}

async function handleApi(request: Request, env: Env, url: URL): Promise<Response> {
  await ensureSchema(env);
  const { pathname } = url;
  const method = request.method;

  if (pathname === '/api/health') return json({ ok: true });
  if (pathname === '/api/uploads/init' || pathname.startsWith('/api/uploads/')) {
    return handleUploads(request, env, url);
  }
  if (pathname === '/api/documents' || pathname.startsWith('/api/documents/')) {
    return handleDocuments(request, env, url);
  }
  if (pathname === '/api/todos' || pathname.startsWith('/api/todos/')) {
    return handleTodos(request, env, url);
  }
  if (pathname === '/api/stats' && method === 'GET') return handleStats(env);
  if (pathname === '/api/chat' && method === 'POST') return handleChat(request, env);
  if (pathname === '/api/subjects') {
    return json({ subjects: Object.entries(SUBJECT_LABEL).map(([value, label]) => ({ value, label })) });
  }
  return error('接口不存在', 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (err) {
        console.error('API error', err);
        return error('服务暂时出了点问题，请稍后再试', 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
