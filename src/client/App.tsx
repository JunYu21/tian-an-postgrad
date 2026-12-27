import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react';
import { CalendarCheck, FolderCog, LayoutDashboard, PencilLine, ArrowUpRight } from 'lucide-react';
import { AppContext, useApp } from './app-context';
import type { AppContextValue } from './app-context';
import { api } from './lib/api';
import type { DocumentDetail, DocumentMeta } from '../shared/types';
import HomePage from './pages/HomePage';
import StudyPage from './pages/StudyPage';
import DashboardPage from './pages/admin/DashboardPage';
import AdminDocsPage from './pages/admin/AdminDocsPage';
import './styles.css';

function normalizePath(raw: string): string {
  let path = raw || '/';
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path;
}

export function AppLink({
  to,
  children,
  onClick,
  ...rest
}: { to: string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const { navigate } = useApp();
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <span className={`brand ${light ? 'brand--light' : ''}`}>
      <span className="brand__seal" aria-hidden="true">
        岸
      </span>
      <span className="brand__text">
        <strong>题岸</strong>
        <small>考研备考台</small>
      </span>
    </span>
  );
}

function SiteHeader({ active }: { active: 'home' | 'study' }) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <AppLink to="/" className="site-header__brand" aria-label="题岸首页">
          <BrandMark />
        </AppLink>
        <nav className="site-nav" aria-label="主导航">
          <AppLink to="/" className={`site-nav__item ${active === 'home' ? 'is-active' : ''}`}>
            <CalendarCheck size={17} strokeWidth={2} aria-hidden="true" />
            今日
          </AppLink>
          <AppLink
            to="/study"
            className={`site-nav__item ${active === 'study' ? 'is-active' : ''}`}
          >
            <PencilLine size={17} strokeWidth={2} aria-hidden="true" />
            学习区
          </AppLink>
        </nav>
        <AppLink to="/admin" className="site-header__admin">
          <FolderCog size={16} strokeWidth={2} aria-hidden="true" />
          <span>资料后台</span>
        </AppLink>
      </div>
    </header>
  );
}

const ADMIN_NAV = [
  { to: '/admin', label: '资料概览', icon: LayoutDashboard, key: 'dashboard' },
  { to: '/admin/courseware', label: '课件管理', icon: FolderCog, key: 'courseware' },
  { to: '/admin/exercise', label: '习题管理', icon: PencilLine, key: 'exercise' },
] as const;

function AdminLayout({
  active,
  children,
}: {
  active: 'dashboard' | 'courseware' | 'exercise';
  children: ReactNode;
}) {
  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <AppLink to="/admin" className="admin-side__brand" aria-label="题岸资料后台">
          <BrandMark light />
        </AppLink>
        <div className="admin-side__label">资料后台</div>
        <nav className="admin-nav" aria-label="后台导航">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <AppLink
                key={item.key}
                to={item.to}
                className={`admin-nav__item ${active === item.key ? 'is-active' : ''}`}
              >
                <Icon size={18} strokeWidth={2} aria-hidden="true" />
                {item.label}
              </AppLink>
            );
          })}
        </nav>
        <div className="admin-side__foot">
          <AppLink to="/" className="admin-side__back">
            <ArrowUpRight size={16} aria-hidden="true" />
            回到前台
          </AppLink>
          <p>把资料放整齐，<br />把今天的书读到岸上。</p>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-mobile-bar">
          <AppLink to="/admin">
            <BrandMark light />
          </AppLink>
          <nav className="admin-mobile-nav">
            {ADMIN_NAV.map((item) => (
              <AppLink
                key={item.key}
                to={item.to}
                className={active === item.key ? 'is-active' : ''}
              >
                {item.label}
              </AppLink>
            ))}
            <AppLink to="/" className="admin-mobile-nav__back">
              回到前台
            </AppLink>
          </nav>
        </header>
        {children}
      </div>
    </div>
  );
}

function AppRoutes() {
  const { path } = useApp();
  if (path === '/') {
    return (
      <div className="front-shell">
        <SiteHeader active="home" />
        <HomePage />
      </div>
    );
  }
  if (path === '/study') {
    return <StudyPage />;
  }
  if (path === '/admin') {
    return (
      <AdminLayout active="dashboard">
        <DashboardPage />
      </AdminLayout>
    );
  }
  if (path === '/admin/courseware') {
    return (
      <AdminLayout active="courseware">
        <AdminDocsPage key="courseware" type="courseware" />
      </AdminLayout>
    );
  }
  if (path === '/admin/exercise') {
    return (
      <AdminLayout active="exercise">
        <AdminDocsPage key="exercise" type="exercise" />
      </AdminLayout>
    );
  }
  return (
    <div className="front-shell">
      <SiteHeader active="home" />
      <main className="not-found">
        <p className="not-found__code">404</p>
        <h1>这一页还没有资料</h1>
        <p>回到今日待办，或者去资料后台整理你的备考内容。</p>
        <div className="not-found__actions">
          <AppLink to="/" className="btn btn--primary">回到今日</AppLink>
          <AppLink to="/admin" className="btn btn--ghost">打开资料后台</AppLink>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));
  const [docs, setDocs] = useState<DocumentMeta[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [docsError, setDocsError] = useState('');
  const cacheRef = useRef(new Map<string, DocumentDetail>());

  const navigate = useCallback((to: string) => {
    const next = normalizePath(to);
    if (next !== normalizePath(window.location.pathname)) {
      window.history.pushState({}, '', next);
    }
    setPath(next);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPop = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const clearDocCache = useCallback(() => {
    cacheRef.current.clear();
  }, []);

  const refreshDocs = useCallback(async () => {
    try {
      const res = await api.listDocuments();
      cacheRef.current.clear();
      setDocs(res.documents);
      setDocsError('');
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : '资料加载失败');
      throw err;
    } finally {
      setDocsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshDocs().catch(() => {
      /* error is reflected in docsError */
    });
  }, [refreshDocs]);

  const loadDoc = useCallback(async (id: string, force = false): Promise<DocumentDetail> => {
    if (!force) {
      const cached = cacheRef.current.get(id);
      if (cached) return cached;
    }
    const detail = await api.getDocument(id);
    cacheRef.current.set(id, detail);
    return detail;
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      path,
      navigate,
      docs,
      docsLoading,
      docsError,
      refreshDocs,
      loadDoc,
      clearDocCache,
    }),
    [path, navigate, docs, docsLoading, docsError, refreshDocs, loadDoc, clearDocCache],
  );

  return (
    <AppContext.Provider value={value}>
      <AppRoutes />
    </AppContext.Provider>
  );
}
