import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  MessageSquareText,
  PanelRightClose,
  Send,
} from 'lucide-react';
import { api } from '../lib/api';
import { SUBJECT_COLOR, SUBJECT_LABEL, TYPE_LABEL } from '../../shared/constants';
import type { ChatReply, DocumentMeta } from '../../shared/types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  reply?: ChatReply;
  isError?: boolean;
}

interface AssistantPanelProps {
  open: boolean;
  docs: DocumentMeta[];
  onClose: () => void;
  onLocate: (docId: string) => void;
}

const SUGGESTIONS = [
  '总结当前资料的主要内容',
  '有哪些易错点？',
  '核心方法有哪些？',
];

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function AssistantPanel({ open, docs, onClose, onLocate }: AssistantPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [input]);

  const docIds = docs.map((doc) => doc.id);

  const send = async (raw: string) => {
    const question = raw.trim();
    if (!question || sending) return;
    const userMessage: ChatMessage = { id: makeId(), role: 'user', text: question };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    inputRef.current?.focus();

    if (docIds.length === 0) {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId(),
          role: 'assistant',
          text: '先在上方分屏里选择至少一份资料，我会结合当前分屏内容帮你梳理和查找。',
        },
      ]);
      return;
    }

    setSending(true);
    try {
      const reply = await api.chat(question, docIds);
      setMessages((prev) => [...prev, { id: makeId(), role: 'assistant', reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId(),
          role: 'assistant',
          text: err instanceof Error ? err.message : '助手暂时没有回应，请稍后再试。',
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(input);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(input);
    }
  };

  return (
    <>
      <button
        type="button"
        className={`assistant-scrim ${open ? 'is-visible' : ''}`}
        aria-label="收起资料助手"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
      />
      <aside
        className={`assistant ${open ? 'is-open' : 'is-closed'}`}
        aria-label="资料助手"
        aria-hidden={!open}
      >
        <div className="assistant__inner">
          <header className="assistant__head">
            <div className="assistant__head-title">
              <span className="assistant__mark" aria-hidden="true">
                问
              </span>
              <div>
                <strong>资料助手</strong>
                <span>基于当前分屏资料检索与梳理</span>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="隐藏资料助手"
              title="隐藏助手"
            >
              <PanelRightClose size={18} />
            </button>
          </header>

          <div className="assistant__scope">
            <div className="assistant__scope-label">
              <BookOpen size={13} aria-hidden="true" />
              当前分屏 · {docs.length} 份资料
            </div>
            {docs.length > 0 ? (
              <div className="assistant__scope-list">
                {docs.map((doc) => (
                  <span className="scope-chip" key={doc.id} title={doc.title}>
                    <span
                      className="subject-dot"
                      style={{ background: SUBJECT_COLOR[doc.subject] }}
                      aria-hidden="true"
                    />
                    {SUBJECT_LABEL[doc.subject]} · {TYPE_LABEL[doc.type]}
                  </span>
                ))}
              </div>
            ) : (
              <p className="assistant__scope-empty">分屏里还没有资料，先选一份再来提问。</p>
            )}
          </div>

          <div className="assistant__messages" role="log" aria-live="polite">
            {messages.length === 0 && (
              <div className="assistant__welcome">
                <span className="assistant__welcome-icon" aria-hidden="true">
                  <MessageSquareText size={22} strokeWidth={1.8} />
                </span>
                <h3>把资料读薄一点</h3>
                <p>
                  {docs.length > 0
                    ? `我已看到分屏里的 ${docs.length} 份资料。可以让我梳理框架，也可以直接问某个概念、方法或易错点。`
                    : '分屏里还没有资料。选好文档后，我可以帮你梳理重点、定位概念和易错点。'}
                </p>
                <div className="assistant__chips">
                  {SUGGESTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className="assistant__chip"
                      onClick={() => send(item)}
                      disabled={sending}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <p className="assistant__note">
                  答案只来自当前分屏资料，并附上出处；没有找到时会明确告诉你。
                </p>
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`chat-msg chat-msg--${message.role} ${
                  message.isError ? 'is-error' : ''
                }`}
              >
                {message.role === 'user' ? (
                  <div className="chat-bubble chat-bubble--user">{message.text}</div>
                ) : message.reply ? (
                  <div className="chat-bubble chat-bubble--assistant">
                    <p>{message.reply.answer}</p>
                    {message.reply.bullets.length > 0 && (
                      <ul className="chat-points">
                        {message.reply.bullets.map((bullet, index) => (
                          <li key={index}>{bullet}</li>
                        ))}
                      </ul>
                    )}
                    {message.reply.sources.length > 0 && (
                      <div className="chat-sources">
                        <span className="chat-sources__label">出处 · 点击定位到分屏</span>
                        <div className="chat-sources__list">
                          {message.reply.sources.map((source) => (
                            <button
                              key={source.docId}
                              type="button"
                              className="chat-source"
                              onClick={() => onLocate(source.docId)}
                              title={`定位到：${source.title}`}
                            >
                              <span
                                className="subject-dot"
                                style={{ background: SUBJECT_COLOR[source.subject] }}
                                aria-hidden="true"
                              />
                              <span>{source.title}</span>
                              <ArrowUpRight size={13} aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="chat-bubble chat-bubble--assistant">{message.text}</div>
                )}
              </div>
            ))}

            {sending && (
              <div className="chat-msg chat-msg--assistant">
                <div className="chat-bubble chat-bubble--assistant chat-typing" aria-label="正在整理答案">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form className="assistant__composer" onSubmit={handleSubmit}>
            <div className="assistant__inputwrap">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={docs.length ? '问一个关于当前资料的问题…' : '先选择资料，再开始提问…'}
                rows={1}
                aria-label="输入问题"
                maxLength={500}
              />
              <button
                type="submit"
                className="assistant__send"
                disabled={sending || !input.trim()}
                aria-label="发送问题"
                title="发送（Enter）"
              >
                <Send size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="assistant__hint">
              <span>Enter 发送 · Shift + Enter 换行</span>
              <span>检索当前 {docs.length} 份资料</span>
            </div>
          </form>
        </div>
      </aside>
    </>
  );
}
