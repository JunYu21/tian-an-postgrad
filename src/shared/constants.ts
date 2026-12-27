import type { DocType, Subject } from './types';

export const SUBJECTS: Subject[] = ['math', 'english', 'politics', 'major'];

export const SUBJECT_LABEL: Record<Subject, string> = {
  math: '数学',
  english: '英语',
  politics: '政治',
  major: '专业课',
};

export const SUBJECT_EN: Record<Subject, string> = {
  math: 'MATH',
  english: 'ENGLISH',
  politics: 'POLITICS',
  major: 'MAJOR',
};

export const SUBJECT_COLOR: Record<Subject, string> = {
  math: '#2c6da3',
  english: '#b5762a',
  politics: '#c14c3d',
  major: '#2f7a5e',
};

export const TYPE_LABEL: Record<DocType, string> = {
  courseware: '课件',
  exercise: '习题',
};

export const TYPES: DocType[] = ['courseware', 'exercise'];

export function isSubject(value: unknown): value is Subject {
  return typeof value === 'string' && (SUBJECTS as string[]).includes(value);
}

export function isDocType(value: unknown): value is DocType {
  return value === 'courseware' || value === 'exercise';
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function localDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateCN(date: Date): { year: string; monthDay: string; weekday: string } {
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return {
    year: String(date.getFullYear()),
    monthDay: `${date.getMonth() + 1}月${date.getDate()}日`,
    weekday: weekdays[date.getDay()],
  };
}

export function relativeDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  const day = 86400000;
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < day * 7) return `${Math.floor(diff / day)} 天前`;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}
