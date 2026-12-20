import { useCallback, useEffect, useState } from 'react';
import { ThemeToggle } from '../components/ThemeToggle';
import { api } from '../lib/api';
import { useContent } from '../lib/content';
import type { Paper, Post, SiteConfig } from '../lib/types';
import { BackupPanel } from './BackupPanel';
import { PapersPanel } from './PapersPanel';
import { PostsPanel } from './PostsPanel';
import { AppearancePanel, BlogPanel, HomePanel, ResearchPanel } from './SitePanels';
import { Notice } from './ui';

type TabId = 'home' | 'blog' | 'research' | 'appearance' | 'posts' | 'papers' | 'backup';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'blog', label: 'Blog page' },
  { id: 'research', label: 'Research page' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'posts', label: 'Posts' },
  { id: 'papers', label: 'Research papers' },
  { id: 'backup', label: 'Backup & access' },
];

function sortAdminPosts(posts: Post[]): Post[] {
  return [...posts].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

function sortAdminPapers(papers: Paper[]): Paper[] {
  return [...papers].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

export function AdminDashboard({ onSignedOut }: { onSignedOut: () => void }) {
  const { refresh } = useContent();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savedSite, setSavedSite] = useState<SiteConfig | null>(null);
  const [draft, setDraft] = useState<SiteConfig | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [tab, setTab] = useState<TabId>('home');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [postDirty, setPostDirty] = useState(false);
  const [paperDirty, setPaperDirty] = useState(false);

  const isSiteTab =
    tab === 'home' || tab === 'blog' || tab === 'research' || tab === 'appearance';
  const siteDirty =
    draft !== null && savedSite !== null && JSON.stringify(draft) !== JSON.stringify(savedSite);
  const anyDirty = siteDirty || postDirty || paperDirty;

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.adminContent();
      setSavedSite(data.site);
      setDraft(data.site);
      setPosts(sortAdminPosts(data.posts));
      setPapers(sortAdminPapers(data.papers));
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Could not load the admin content.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  useEffect(() => {
    if (!anyDirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [anyDirty]);

  useEffect(() => {
    if (!saveNotice) return;
    const timer = window.setTimeout(() => setSaveNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [saveNotice]);

  const handleSaveSite = useCallback(async () => {
    if (!draft || saving) return;
    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      const response = await api.saveSite(draft);
      setDraft(response.site);
      setSavedSite(response.site);
      setSaveNotice('All changes saved.');
      void refresh();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  }, [draft, saving, refresh]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        if (!isSiteTab) return;
        event.preventDefault();
        if (siteDirty && !saving) void handleSaveSite();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSiteTab, siteDirty, saving, handleSaveSite]);

  const handlePostSaved = useCallback(
    (post: Post) => {
      setPosts((previous) => {
        const exists = previous.some((item) => item.id === post.id);
        return sortAdminPosts(
          exists
            ? previous.map((item) => (item.id === post.id ? post : item))
            : [...previous, post],
        );
      });
      void refresh();
    },
    [refresh],
  );

  const handlePostDeleted = useCallback(
    (id: string) => {
      setPosts((previous) => previous.filter((item) => item.id !== id));
      void refresh();
    },
    [refresh],
  );

  const handlePaperSaved = useCallback(
    (paper: Paper) => {
      setPapers((previous) => {
        const exists = previous.some((item) => item.id === paper.id);
        return sortAdminPapers(
          exists
            ? previous.map((item) => (item.id === paper.id ? paper : item))
            : [...previous, paper],
        );
      });
      void refresh();
    },
    [refresh],
  );

  const handlePaperDeleted = useCallback(
    (id: string) => {
      setPapers((previous) => previous.filter((item) => item.id !== id));
      void refresh();
    },
    [refresh],
  );

  async function handleLogout() {
    if (anyDirty && !window.confirm('You have unsaved changes. Log out anyway?')) {
      return;
    }
    try {
      await api.logout();
    } catch {
      // The session is discarded locally either way.
    }
    onSignedOut();
  }

  if (loading) {
    return (
      <div className="admin-shell">
        <div className="admin-boot" aria-live="polite">
          Loading admin…
        </div>
      </div>
    );
  }

  if (loadError || !draft) {
    return (
      <div className="admin-shell">
        <div className="admin-load-error">
          <Notice>{loadError ?? 'Could not load the admin content.'}</Notice>
          <button type="button" className="btn btn-small" onClick={() => void loadAdmin()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <div className="admin-brand">
            <span className="admin-brand-mark">Admin</span>
            <span className="admin-brand-sep" aria-hidden="true">
              /
            </span>
            <span className="admin-brand-site">{draft.name}</span>
          </div>
          <div className="admin-topbar-actions">
            <a
              className="btn btn-quiet btn-small"
              href="/"
              target="_blank"
              rel="noopener noreferrer"
            >
              View site ↗
            </a>
            <ThemeToggle />
            <button
              type="button"
              className="btn btn-quiet btn-small"
              onClick={() => void handleLogout()}
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <div className="admin-layout">
        <aside className="admin-sidebar" aria-label="Admin sections">
          <p className="admin-sidebar-label">Manage</p>
          <nav className="admin-tabs">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`admin-tab${tab === item.id ? ' is-active' : ''}`}
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => setTab(item.id)}
              >
                <span>{item.label}</span>
                {item.id === 'posts' && posts.length > 0 && (
                  <span className="tab-count">{posts.length}</span>
                )}
                {item.id === 'papers' && papers.length > 0 && (
                  <span className="tab-count">{papers.length}</span>
                )}
              </button>
            ))}
          </nav>
        </aside>

        <div className="admin-content">
          <div className="admin-content-head">
            <h1>{TABS.find((item) => item.id === tab)?.label}</h1>
            {isSiteTab && (
              <div className="admin-save-area">
                <span
                  className={`save-status${siteDirty ? ' is-dirty' : ''}`}
                  aria-live="polite"
                >
                  {saving ? 'Saving…' : siteDirty ? 'Unsaved changes' : saveNotice ?? ''}
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  disabled={!siteDirty || saving}
                  onClick={() => void handleSaveSite()}
                >
                  Save changes
                </button>
              </div>
            )}
          </div>

          <p className="admin-deploy-hint">
            Changes commit to GitHub Pages and go live about a minute after saving.
          </p>

          {isSiteTab && saveError && <Notice>{saveError}</Notice>}

          <div className="admin-pane" hidden={tab !== 'home'}>
            <HomePanel site={draft} onChange={setDraft} />
          </div>
          <div className="admin-pane" hidden={tab !== 'blog'}>
            <BlogPanel site={draft} onChange={setDraft} />
          </div>
          <div className="admin-pane" hidden={tab !== 'research'}>
            <ResearchPanel site={draft} onChange={setDraft} />
          </div>
          <div className="admin-pane" hidden={tab !== 'appearance'}>
            <AppearancePanel site={draft} onChange={setDraft} />
          </div>
          <div className="admin-pane" hidden={tab !== 'posts'}>
            <PostsPanel
              posts={posts}
              onPostSaved={handlePostSaved}
              onPostDeleted={handlePostDeleted}
              onEditingDirtyChange={setPostDirty}
            />
          </div>
          <div className="admin-pane" hidden={tab !== 'papers'}>
            <PapersPanel
              papers={papers}
              onPaperSaved={handlePaperSaved}
              onPaperDeleted={handlePaperDeleted}
              onEditingDirtyChange={setPaperDirty}
            />
          </div>
          <div className="admin-pane" hidden={tab !== 'backup'}>
            <BackupPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
