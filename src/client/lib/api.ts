import type {
  ChatReply,
  DocType,
  DocumentDetail,
  DocumentMeta,
  Stats,
  Subject,
  Todo,
} from '../../shared/types';

export interface UploadInit {
  uploadId: string;
  chunkSize: number;
  chunkCount: number;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  let response: Response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error('网络连接失败，请检查网络后重试');
  }
  let data: any = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    throw new Error(data?.error || `请求失败（${response.status}）`);
  }
  return data as T;
}

export const api = {
  listDocuments(): Promise<{ documents: DocumentMeta[] }> {
    return request('/api/documents');
  },
  getDocument(id: string): Promise<DocumentDetail> {
    return request(`/api/documents/${encodeURIComponent(id)}`);
  },
  updateDocument(
    id: string,
    patch: { title: string; type: DocType; subject: Subject; description: string },
  ): Promise<DocumentMeta> {
    return request(`/api/documents/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },
  deleteDocument(id: string): Promise<{ ok: true }> {
    return request(`/api/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  deleteDocuments(ids: string[]): Promise<{ ok: true; deleted: number; failed: number }> {
    return request('/api/documents/batch-delete', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });
  },
  initUpload(fileName: string, size: number): Promise<UploadInit> {
    return request('/api/uploads/init', {
      method: 'POST',
      body: JSON.stringify({ file_name: fileName, size }),
    });
  },
  uploadPart(uploadId: string, index: number, part: Blob): Promise<{ ok: true; index: number; received: number }> {
    return request(`/api/uploads/${encodeURIComponent(uploadId)}/parts/${index}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/octet-stream' },
      body: part,
    });
  },
  cancelUpload(uploadId: string): Promise<{ ok: true }> {
    return request(`/api/uploads/${encodeURIComponent(uploadId)}`, { method: 'DELETE' });
  },
  createDocument(payload: {
    title: string;
    type: DocType;
    subject: Subject;
    description: string;
    content_text: string;
    preview_html: string;
    uploadId?: string;
  }): Promise<DocumentMeta> {
    return request('/api/documents', { method: 'POST', body: JSON.stringify(payload) });
  },
  stats(): Promise<Stats> {
    return request('/api/stats');
  },
  listTodos(date: string): Promise<{ todos: Todo[] }> {
    return request(`/api/todos?date=${encodeURIComponent(date)}`);
  },
  createTodo(payload: { title: string; subject: Subject | ''; due_date: string }): Promise<Todo> {
    return request('/api/todos', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateTodo(id: string, patch: Partial<Pick<Todo, 'title' | 'subject' | 'done'>>): Promise<Todo> {
    return request(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  deleteTodo(id: string): Promise<{ ok: true }> {
    return request(`/api/todos/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  reorderTodos(ids: string[]): Promise<{ ok: true }> {
    return request('/api/todos/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    });
  },
  chat(question: string, docIds: string[]): Promise<ChatReply> {
    return request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ question, docIds }),
    });
  },
};
