import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { loadPublicContent } from './publicContent';
import type { ContentPayload } from './types';

interface ContentContextValue {
  content: ContentPayload;
  refresh: () => Promise<void>;
}

const ContentContext = createContext<ContentContextValue | null>(null);

export function ContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<ContentPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await loadPublicContent();
      setContent(data);
      setError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not load the site.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(async () => {
    try {
      const data = await loadPublicContent();
      setContent(data);
    } catch {
      // Keep showing the last good copy if a background refresh fails.
    }
  }, []);

  const value = useMemo(
    () => (content ? { content, refresh } : null),
    [content, refresh],
  );

  if (loading) return null;

  if (!value) {
    return (
      <div className="boot-error" role="alert">
        <p className="boot-error-title">Could not load the site.</p>
        <p className="boot-error-text">{error}</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setLoading(true);
            void load();
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useContent(): ContentContextValue {
  const context = useContext(ContentContext);
  if (!context) throw new Error('useContent must be used inside ContentProvider.');
  return context;
}
