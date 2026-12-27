import { useCallback, useEffect, useState } from 'react';
import { Eye, FolderOpen, Plus, RotateCw } from 'lucide-react';
import { AppLink } from '../../App';
import { useApp } from '../../app-context';
import PreviewModal from '../../components/PreviewModal';
import { api } from '../../lib/api';
import {
  SUBJECT_COLOR,
  SUBJECT_LABEL,
  TYPE_LABEL,
  formatBytes,
  relativeDate,
} from '../../../shared/constants';
import type { DocumentMeta, Stats } from '../../../shared/types';

export default function DashboardPage() {
  const { docs, docsLoading, docsError, refreshDocs } = useApp();
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');
  const [previewDoc, setPreviewDoc] = useState<DocumentMeta | null>(null);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const data = await api.stats();
      setStats(data);
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : '统计数据加载失败');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const recentDocs = docs.slice(0, 6);
  const coursewarePercent =
    stats && stats.totalDocs > 0 ? Math.round((stats.totalCourseware / stats.totalDocs) * 100) : 0;
  const exercisePercent = stats && stats.totalDocs > 0 ? 100 - coursewarePercent : 0;
  const maxSubjectTotal = stats
    ? Math.max(1, ...stats.bySubject.map((item) => item.total))
    : 1;

  return (
    <main className="admin-page">
      <header className="admin-page__head">
        <div>
          <span className="section-kicker">资料后台</span>
          <h1>各科资料统计</h1>
          <p>四科的课件和习题攒了多少，一眼看清。资料越整齐，学习区越好找。</p>
        </div>
        <div className="admin-page__actions">
          <AppLink to="/admin/courseware" className="btn btn--ghost">
            管理课件
          </AppLink>
          <AppLink to="/admin/exercise" className="btn btn--ghost">
            管理习题
          </AppLink>
          <AppLink to="/admin/courseware" className="btn btn--primary">
            <Plus size={17} aria-hidden="true" />
            添加资料
          </AppLink>
        </div>
      </header>

      {(docsError || statsError) && (
        <div className="admin-error" role="alert">
          <span>{statsError ? `统计数据加载失败：${statsError}` : `资料列表加载失败：${docsError}`}</span>
          <button
            type="button"
            className="btn btn--paper btn--sm"
            onClick={() => {
              loadStats();
              refreshDocs().catch(() => undefined);
            }}
          >
            <RotateCw size={14} aria-hidden="true" />
            重试
          </button>
        </div>
      )}

      {statsLoading && !stats ? (
        <section className="stats-hero stats-hero--loading" aria-label="正在加载统计">
          <div className="stats-skeleton stats-skeleton--big" />
          <div className="stats-skeleton-grid">
            <span />
            <span />
            <span />
            <span />
          </div>
        </section>
      ) : stats ? (
        <section className="stats-hero" aria-label="资料总览">
          <div className="stats-total">
            <span className="stats-total__label">资料总数</span>
            <div className="stats-total__num">
              {stats.totalDocs}
              <small>份</small>
            </div>
            <div className="stats-split" aria-hidden="true">
              <span className="stats-split__cw" style={{ width: `${coursewarePercent}%` }} />
              <span className="stats-split__ex" style={{ width: `${exercisePercent}%` }} />
            </div>
            <div className="stats-legend">
              <span>
                <i className="legend-swatch legend-swatch--cw" aria-hidden="true" />
                课件 {stats.totalCourseware} 份 · {coursewarePercent}%
              </span>
              <span>
                <i className="legend-swatch legend-swatch--ex" aria-hidden="true" />
                习题 {stats.totalExercise} 份 · {exercisePercent}%
              </span>
            </div>
          </div>

          <div className="stats-tiles">
            <div className="stats-tile">
              <span className="stats-tile__label">课件</span>
              <strong>{stats.totalCourseware}</strong>
              <small>份讲义与笔记</small>
            </div>
            <div className="stats-tile">
              <span className="stats-tile__label">习题</span>
              <strong>{stats.totalExercise}</strong>
              <small>份练习与真题</small>
            </div>
            <div className="stats-tile">
              <span className="stats-tile__label">本周新增</span>
              <strong>{stats.thisWeekAdded}</strong>
              <small>份新资料</small>
            </div>
            <div className="stats-tile">
              <span className="stats-tile__label">资料体积</span>
              <strong className="stats-tile__strong--sm">{formatBytes(stats.totalBytes)}</strong>
              <small>已保存的文件大小</small>
            </div>
          </div>
        </section>
      ) : null}

      {stats && (
        <section className="subject-overview" aria-labelledby="subject-stats-title">
          <header className="section-head">
            <div>
              <h2 id="subject-stats-title">四科资料分布</h2>
              <p>横条长度按资料最多的学科等比显示，实色是课件，浅色是习题。</p>
            </div>
            <div className="subject-legend" aria-hidden="true">
              <span>
                <i className="legend-swatch legend-swatch--solid" />
                课件
              </span>
              <span>
                <i className="legend-swatch legend-swatch--soft" />
                习题
              </span>
            </div>
          </header>

          <div className="subject-rows">
            {stats.bySubject.map((item) => (
              <div className="subject-row" key={item.subject}>
                <div className="subject-row__name">
                  <span
                    className="subject-row__dot"
                    style={{ background: SUBJECT_COLOR[item.subject] }}
                    aria-hidden="true"
                  />
                  <strong>{SUBJECT_LABEL[item.subject]}</strong>
                </div>
                <div
                  className="subject-row__track"
                  role="img"
                  aria-label={`${SUBJECT_LABEL[item.subject]}：课件 ${item.courseware} 份，习题 ${item.exercise} 份`}
                >
                  {item.total === 0 ? (
                    <span className="subject-row__zero">这一科还没有资料</span>
                  ) : (
                    <>
                      {item.courseware > 0 && (
                        <span
                          className="subject-row__seg subject-row__seg--solid"
                          style={{
                            width: `${(item.courseware / maxSubjectTotal) * 100}%`,
                            background: SUBJECT_COLOR[item.subject],
                          }}
                        />
                      )}
                      {item.exercise > 0 && (
                        <span
                          className="subject-row__seg subject-row__seg--soft"
                          style={{
                            width: `${(item.exercise / maxSubjectTotal) * 100}%`,
                            background: SUBJECT_COLOR[item.subject],
                          }}
                        />
                      )}
                    </>
                  )}
                </div>
                <div className="subject-row__nums">
                  <span>
                    <strong>{item.courseware}</strong> 课件
                  </span>
                  <span>
                    <strong>{item.exercise}</strong> 习题
                  </span>
                </div>
                <div className="subject-row__size">{formatBytes(item.bytes)}</div>
                <div className="subject-row__links">
                  <AppLink to="/admin/courseware">课件</AppLink>
                  <AppLink to="/admin/exercise">习题</AppLink>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="recent-docs-panel" aria-labelledby="recent-docs-title">
        <header className="section-head">
          <div>
            <h2 id="recent-docs-title">最近更新</h2>
            <p>刚刚上传或修改过的资料。</p>
          </div>
        </header>

        {docsLoading ? (
          <div className="table-skeleton" aria-label="正在加载资料">
            <span />
            <span />
            <span />
          </div>
        ) : recentDocs.length === 0 ? (
          <div className="docs-empty docs-empty--compact">
            <span className="docs-empty__icon" aria-hidden="true">
              <FolderOpen size={26} strokeWidth={1.6} />
            </span>
            <strong>还没有资料</strong>
            <p>进入课件管理或习题管理，上传第一份备考资料。</p>
            <AppLink to="/admin/courseware" className="btn btn--primary btn--sm">
              <Plus size={15} aria-hidden="true" />
              上传资料
            </AppLink>
          </div>
        ) : (
          <div className="recent-admin-list">
            {recentDocs.map((doc) => (
              <div className="recent-admin-row" key={doc.id}>
                <span
                  className="recent-item__bar"
                  style={{ background: SUBJECT_COLOR[doc.subject] }}
                  aria-hidden="true"
                />
                <div className="recent-admin-row__main">
                  <strong>{doc.title}</strong>
                  <small>{doc.description || '暂无简介'}</small>
                </div>
                <span className="recent-admin-row__meta">
                  <span
                    className="subject-dot"
                    style={{ background: SUBJECT_COLOR[doc.subject] }}
                    aria-hidden="true"
                  />
                  {SUBJECT_LABEL[doc.subject]} · {TYPE_LABEL[doc.type]}
                </span>
                <span className="recent-admin-row__date">{relativeDate(doc.updated_at)}</span>
                <button
                  type="button"
                  className="row-action"
                  onClick={() => setPreviewDoc(doc)}
                  aria-label={`预览：${doc.title}`}
                >
                  <Eye size={15} aria-hidden="true" />
                  <span>预览</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {previewDoc && <PreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
    </main>
  );
}
