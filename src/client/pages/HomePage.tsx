import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  GripVertical,
  Layers,
  MessageSquareText,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { AppLink } from '../App';
import { useApp } from '../app-context';
import { api } from '../lib/api';
import {
  SUBJECTS,
  SUBJECT_COLOR,
  SUBJECT_LABEL,
  TYPE_LABEL,
  formatDateCN,
  localDateString,
  relativeDate,
} from '../../shared/constants';
import type { Subject, Todo } from '../../shared/types';

const TIPS = [
  '先做题，再回看笔记。让错题告诉你今天该补哪一块。',
  '一份资料读三遍，不如合上它复述一遍。',
  '背不下来的内容，先试着讲给别人听。',
  '今天没完成的计划，不要全部堆到明天。挑最重要的一件补上。',
  '错题不是污点，是下一次得分的路标。',
  '英语长难句先找主干，再处理修饰成分。',
  '政治选择题的易错点，往往藏在“绝对化”的表述里。',
];

export default function HomePage() {
  const { docs, docsLoading } = useApp();
  const now = useMemo(() => new Date(), []);
  const today = useMemo(() => localDateString(now), [now]);
  const dateParts = useMemo(() => formatDateCN(now), [now]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<Subject | ''>('');
  const [adding, setAdding] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [recentlyDeleted, setRecentlyDeleted] = useState<Todo | null>(null);
  const undoTimer = useRef<number | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const todosRef = useRef<Todo[]>(todos);
  todosRef.current = todos;
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const orderTickRef = useRef(0);

  const loadTodos = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.listTodos(today);
      setTodos(res.todos);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '今日待办加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTodos();
    return () => {
      if (undoTimer.current) window.clearTimeout(undoTimer.current);
      dragCleanupRef.current?.();
      document.body.classList.remove('is-reordering');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  const moveTodo = (list: Todo[], id: string, targetIndex: number): Todo[] => {
    const from = list.findIndex((item) => item.id === id);
    if (from < 0 || targetIndex < 0 || targetIndex >= list.length || from === targetIndex) {
      return list;
    }
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(targetIndex, 0, moved);
    return next;
  };

  const persistTodoOrder = async (ordered: Todo[], previous: Todo[]) => {
    const tick = ++orderTickRef.current;
    setActionError('');
    try {
      await api.reorderTodos(ordered.map((item) => item.id));
    } catch (err) {
      if (orderTickRef.current === tick) {
        todosRef.current = previous;
        setTodos(previous);
      }
      setActionError(err instanceof Error ? err.message : '调整顺序失败，请重试');
    }
  };

  const startTodoDrag = (event: ReactPointerEvent<HTMLButtonElement>, todo: Todo) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (busyIds.has(todo.id) || dragCleanupRef.current) return;
    const list = listRef.current;
    if (!list) return;
    event.preventDefault();
    const initial = todosRef.current;
    const session = { id: todo.id, pointerId: event.pointerId, initial, latest: initial };
    setDraggingId(todo.id);
    document.body.classList.add('is-reordering');

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      document.body.classList.remove('is-reordering');
      dragCleanupRef.current = null;
      setDraggingId(null);
    };
    const applyMove = (targetIndex: number) => {
      const current = todosRef.current;
      const next = moveTodo(current, session.id, targetIndex);
      if (next === current) return;
      todosRef.current = next;
      session.latest = next;
      setTodos(next);
    };
    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== session.pointerId) return;
      const order = todosRef.current;
      const index = order.findIndex((item) => item.id === session.id);
      if (index < 0) return;
      const elById = new Map<string, HTMLElement>();
      list.querySelectorAll<HTMLElement>('[data-todo-id]').forEach((el) => {
        if (el.dataset.todoId) elById.set(el.dataset.todoId, el);
      });
      const y = moveEvent.clientY;
      const below = order[index + 1];
      const belowEl = below ? elById.get(below.id) : null;
      if (belowEl) {
        const rect = belowEl.getBoundingClientRect();
        if (y > rect.top + rect.height / 2) {
          applyMove(index + 1);
          return;
        }
      }
      const above = order[index - 1];
      const aboveEl = above ? elById.get(above.id) : null;
      if (aboveEl) {
        const rect = aboveEl.getBoundingClientRect();
        if (y < rect.top + rect.height / 2) applyMove(index - 1);
      }
    };
    const finish = (cancelled: boolean) => {
      cleanup();
      if (cancelled) {
        todosRef.current = session.initial;
        setTodos(session.initial);
        return;
      }
      if (session.latest !== session.initial) {
        void persistTodoOrder(session.latest, session.initial);
      }
    };
    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== session.pointerId) return;
      finish(false);
    };
    const onCancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== session.pointerId) return;
      finish(true);
    };
    dragCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  const handleTodoDragKey = (event: ReactKeyboardEvent<HTMLButtonElement>, todo: Todo) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    const current = todosRef.current;
    const index = current.findIndex((item) => item.id === todo.id);
    if (index < 0) return;
    const target = event.key === 'ArrowUp' ? index - 1 : index + 1;
    if (target < 0 || target >= current.length) return;
    event.preventDefault();
    const next = moveTodo(current, todo.id, target);
    if (next === current) return;
    todosRef.current = next;
    setTodos(next);
    void persistTodoOrder(next, current);
  };

  const doneCount = todos.filter((todo) => todo.done === 1).length;
  const totalCount = todos.length;
  const percent = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
  const tip = TIPS[now.getDay()];
  const recentDocs = docs.slice(0, 4);

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    const clean = title.trim();
    if (!clean || adding) return;
    setAdding(true);
    setActionError('');
    try {
      const created = await api.createTodo({ title: clean, subject, due_date: today });
      setTodos((prev) => [...prev, created]);
      setTitle('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '添加失败，请重试');
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (todo: Todo) => {
    if (busyIds.has(todo.id)) return;
    const nextDone = todo.done !== 1;
    setActionError('');
    setBusyIds((prev) => new Set(prev).add(todo.id));
    setTodos((prev) =>
      prev.map((item) =>
        item.id === todo.id
          ? { ...item, done: nextDone ? 1 : 0, completed_at: nextDone ? new Date().toISOString() : null }
          : item,
      ),
    );
    try {
      const updated = await api.updateTodo(todo.id, { done: nextDone ? 1 : 0 });
      setTodos((prev) => prev.map((item) => (item.id === todo.id ? updated : item)));
    } catch (err) {
      setTodos((prev) => prev.map((item) => (item.id === todo.id ? todo : item)));
      setActionError(err instanceof Error ? err.message : '更新失败，请重试');
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(todo.id);
        return next;
      });
    }
  };

  const handleDelete = async (todo: Todo) => {
    if (busyIds.has(todo.id)) return;
    setActionError('');
    const previous = todos;
    setTodos((prev) => prev.filter((item) => item.id !== todo.id));
    setBusyIds((prev) => new Set(prev).add(todo.id));
    try {
      await api.deleteTodo(todo.id);
      setRecentlyDeleted(todo);
      if (undoTimer.current) window.clearTimeout(undoTimer.current);
      undoTimer.current = window.setTimeout(() => setRecentlyDeleted(null), 6000);
    } catch (err) {
      setTodos(previous);
      setActionError(err instanceof Error ? err.message : '删除失败，请重试');
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(todo.id);
        return next;
      });
    }
  };

  const handleUndo = async () => {
    const todo = recentlyDeleted;
    if (!todo) return;
    setRecentlyDeleted(null);
    if (undoTimer.current) window.clearTimeout(undoTimer.current);
    setActionError('');
    try {
      const created = await api.createTodo({
        title: todo.title,
        subject: todo.subject || '',
        due_date: todo.due_date,
      });
      setTodos((prev) => [...prev, created]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '撤销失败，请重新添加');
    }
  };

  return (
    <main className="home-page">
      <div className="home-wrap">
        <section className="home-hero" aria-label="今天的日期">
          <div className="home-hero__date">
            <span className="home-hero__year">{dateParts.year}</span>
            <h1>
              <span className="home-hero__monthday">{dateParts.monthDay}</span>
              <span className="home-hero__weekday">{dateParts.weekday}</span>
            </h1>
          </div>
          <div className="home-hero__quote">
            <p>今天也只做今天的事。</p>
            <span>把大目标，拆成今天能完成的一小步。</span>
          </div>
          <AppLink to="/study" className="btn btn--primary home-hero__cta">
            进入学习区
            <ArrowRight size={17} aria-hidden="true" />
          </AppLink>
        </section>

        <div className="home-grid">
          <section className="todo-board" aria-labelledby="todo-title">
            <header className="todo-board__head">
              <div>
                <span className="section-kicker">今日待办</span>
                <h2 id="todo-title">今天要完成的事</h2>
              </div>
              {totalCount > 0 && (
                <div className="todo-progress" aria-label={`已完成 ${doneCount} 项，共 ${totalCount} 项`}>
                  <div className="todo-progress__nums">
                    <strong>{doneCount}</strong>
                    <span>/ {totalCount} 已完成</span>
                  </div>
                  <div className="todo-progress__track">
                    <span style={{ width: `${percent}%` }} />
                  </div>
                </div>
              )}
            </header>

            <form className="todo-add" onSubmit={handleAdd}>
              <span className="todo-add__plus" aria-hidden="true">
                <Plus size={18} />
              </span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="添加一件今天要完成的事…"
                aria-label="待办内容"
                maxLength={160}
              />
              <select
                value={subject}
                onChange={(event) => setSubject(event.target.value as Subject | '')}
                aria-label="所属学科"
                className="todo-add__subject"
              >
                <option value="">不选学科</option>
                {SUBJECTS.map((item) => (
                  <option key={item} value={item}>
                    {SUBJECT_LABEL[item]}
                  </option>
                ))}
              </select>
              <button type="submit" className="todo-add__submit" disabled={!title.trim() || adding}>
                {adding ? '加入中…' : '加入'}
              </button>
            </form>

            {actionError && (
              <div className="home-alert" role="alert">
                {actionError}
              </div>
            )}

            {loading && (
              <div className="todo-skeletons" aria-label="正在加载待办">
                <span />
                <span />
                <span />
              </div>
            )}

            {!loading && loadError && (
              <div className="home-empty">
                <p>{loadError}</p>
                <button type="button" className="btn btn--paper btn--sm" onClick={loadTodos}>
                  <RotateCw size={14} aria-hidden="true" />
                  重新加载
                </button>
              </div>
            )}

            {!loading && !loadError && todos.length === 0 && (
              <div className="home-empty">
                <span className="home-empty__mark" aria-hidden="true">
                  <Check size={22} />
                </span>
                <strong>今天的清单还是空的</strong>
                <p>先写下最重要的一件事，完成它，再继续。</p>
              </div>
            )}

            {!loading && !loadError && todos.length > 0 && (
              <ul className="todo-list" ref={listRef}>
                {todos.map((todo) => (
                  <li
                    key={todo.id}
                    data-todo-id={todo.id}
                    className={`todo-item ${todo.done ? 'is-done' : ''} ${
                      draggingId === todo.id ? 'is-dragging' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="todo-item__drag"
                      onPointerDown={(event) => startTodoDrag(event, todo)}
                      onKeyDown={(event) => handleTodoDragKey(event, todo)}
                      disabled={busyIds.has(todo.id)}
                      aria-label={`调整顺序：${todo.title}`}
                      title="拖动调整顺序（聚焦后可按 ↑ ↓ 移动）"
                    >
                      <GripVertical size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={todo.done === 1}
                      aria-label={todo.done ? `标记为未完成：${todo.title}` : `标记为已完成：${todo.title}`}
                      className="todo-check"
                      onClick={() => handleToggle(todo)}
                      disabled={busyIds.has(todo.id)}
                    >
                      {todo.done === 1 && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                    </button>
                    <div className="todo-item__text">
                      <span className="todo-item__title">{todo.title}</span>
                      {todo.subject && (
                        <span className="todo-item__meta">
                          <span
                            className="subject-dot"
                            style={{ background: SUBJECT_COLOR[todo.subject as Subject] }}
                            aria-hidden="true"
                          />
                          {SUBJECT_LABEL[todo.subject as Subject]}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="todo-item__del"
                      onClick={() => handleDelete(todo)}
                      disabled={busyIds.has(todo.id)}
                      aria-label={`删除待办：${todo.title}`}
                      title="删除"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {!loading && !loadError && totalCount > 0 && doneCount === totalCount && (
              <div className="todo-finish">
                <span aria-hidden="true">✓</span>
                今天的清单全部完成。剩下的时间，留给复盘和休息。
              </div>
            )}

            {recentlyDeleted && (
              <div className="undo-bar" role="status">
                <span>已删除「{recentlyDeleted.title}」</span>
                <button type="button" onClick={handleUndo}>
                  撤销
                </button>
              </div>
            )}
          </section>

          <aside className="home-side">
            <section className="side-study">
              <div className="side-study__copy">
                <span className="side-study__label">学习区</span>
                <h2>书摊开，问题也摊开。</h2>
                <p>左边读资料，右边问助手。文档数量、分屏大小都由你决定。</p>
              </div>
              <div className="side-study__diagram" aria-hidden="true">
                <div className="mini-pane">
                  <i />
                  <i />
                  <i />
                  <i className="short" />
                </div>
                <div className="mini-pane">
                  <i />
                  <i className="short" />
                  <i />
                </div>
                <div className="mini-assistant">
                  <i />
                  <i className="short" />
                  <b />
                </div>
              </div>
              <ul className="side-study__features">
                <li>
                  <Layers size={15} aria-hidden="true" />
                  单屏到四屏，自由调整
                </li>
                <li>
                  <MessageSquareText size={15} aria-hidden="true" />
                  助手可隐藏，答案带出处
                </li>
              </ul>
              <AppLink to="/study" className="side-study__cta">
                打开学习区
                <ArrowRight size={16} aria-hidden="true" />
              </AppLink>
            </section>

            <section className="side-recent" aria-labelledby="recent-title">
              <header className="side-recent__head">
                <h2 id="recent-title">最近更新的资料</h2>
                <AppLink to="/admin" className="text-link">
                  管理
                </AppLink>
              </header>
              {docsLoading ? (
                <div className="side-recent__skeleton">
                  <span />
                  <span />
                  <span />
                </div>
              ) : recentDocs.length === 0 ? (
                <div className="side-recent__empty">
                  <BookOpen size={20} aria-hidden="true" />
                  <p>还没有资料，去后台上传第一份课件或习题。</p>
                </div>
              ) : (
                <ul className="recent-list">
                  {recentDocs.map((doc) => (
                    <li key={doc.id}>
                      <AppLink
                        to="/study"
                        className="recent-item"
                        onClick={() => {
                          try {
                            localStorage.setItem('tianan-open-doc', doc.id);
                          } catch {
                            /* ignore */
                          }
                        }}
                        title="在学习区打开这份资料"
                      >
                        <span
                          className="recent-item__bar"
                          style={{ background: SUBJECT_COLOR[doc.subject] }}
                          aria-hidden="true"
                        />
                        <span className="recent-item__text">
                          <strong>{doc.title}</strong>
                          <small>
                            {SUBJECT_LABEL[doc.subject]} · {TYPE_LABEL[doc.type]} · {relativeDate(doc.updated_at)}
                          </small>
                        </span>
                      </AppLink>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="side-tip">
              <span className="side-tip__label">今日一句</span>
              <p>{tip}</p>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
