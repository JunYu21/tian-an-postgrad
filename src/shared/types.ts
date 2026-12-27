export type DocType = 'courseware' | 'exercise';
export type Subject = 'math' | 'english' | 'politics' | 'major';

export interface DocumentMeta {
  id: string;
  title: string;
  type: DocType;
  subject: Subject;
  description: string;
  file_name: string;
  mime_type: string;
  size: number;
  source_kind: 'text' | 'file';
  has_file: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentDetail extends DocumentMeta {
  content_text: string;
  preview_html: string;
}

export interface Todo {
  id: string;
  title: string;
  subject: Subject | '';
  due_date: string;
  done: number;
  created_at: string;
  completed_at: string | null;
  sort_order: number;
}

export interface SubjectStat {
  subject: Subject;
  courseware: number;
  exercise: number;
  total: number;
  bytes: number;
}

export interface Stats {
  totalDocs: number;
  totalCourseware: number;
  totalExercise: number;
  totalBytes: number;
  bySubject: SubjectStat[];
  thisWeekAdded: number;
}

export interface ChatSource {
  docId: string;
  title: string;
  subject: Subject;
  type: DocType;
  snippet: string;
  score: number;
}

export interface ChatReply {
  answer: string;
  bullets: string[];
  sources: ChatSource[];
  mode: 'outline' | 'retrieval' | 'none';
}
