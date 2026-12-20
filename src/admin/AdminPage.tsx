import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, SITE_REPO } from '../lib/api';
import { useContent } from '../lib/content';
import { ThemeToggle } from '../components/ThemeToggle';
import { AdminDashboard } from './AdminDashboard';
import { Notice } from './ui';
import './admin.css';

interface AuthState {
  loading: boolean;
  authenticated: boolean;
}

export function AdminPage() {
  const [state, setState] = useState<AuthState>({
    loading: true,
    authenticated: false,
  });
  const [bootError, setBootError] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    setBootError(null);
    try {
      const status = await api.authStatus();
      setState({ loading: false, authenticated: status.authenticated });
    } catch (error) {
      setState({ loading: false, authenticated: false });
      setBootError(
        error instanceof Error ? error.message : 'Could not load the admin.',
      );
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Admin';
    const existing = document.querySelector('meta[name="robots"]');
    let created: HTMLMetaElement | null = null;
    let meta: HTMLMetaElement | null = existing as HTMLMetaElement | null;
    if (!meta) {
      created = document.createElement('meta');
      created.name = 'robots';
      created.content = 'noindex, nofollow';
      document.head.appendChild(created);
      meta = created;
    } else {
      meta.setAttribute('content', 'noindex, nofollow');
    }
    return () => {
      document.title = previousTitle;
      if (created) created.remove();
    };
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      setState((previous) => ({ ...previous, authenticated: false }));
    };
    window.addEventListener('sv:unauthorized', onUnauthorized);
    return () => window.removeEventListener('sv:unauthorized', onUnauthorized);
  }, []);

  if (state.loading) {
    return (
      <div className="admin-shell">
        <div className="admin-boot" aria-live="polite">
          Loading admin…
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="admin-auth">
        <div className="admin-auth-bar">
          <a href="/" className="underline-link">
            ← Back to site
          </a>
          <ThemeToggle />
        </div>
        <main className="admin-auth-main">
          <div className="admin-auth-card">
            <p className="admin-eyebrow">Admin</p>
            <h1>Can&rsquo;t load admin</h1>
            <Notice>{bootError}</Notice>
            <button
              type="button"
              className="btn btn-primary btn-wide"
              onClick={() => {
                setState({ loading: true, authenticated: false });
                void refreshStatus();
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (!state.authenticated) {
    return (
      <AuthScreen
        onAuthenticated={() => setState({ loading: false, authenticated: true })}
      />
    );
  }

  return (
    <AdminDashboard
      onSignedOut={() => setState({ loading: false, authenticated: false })}
    />
  );
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const { content } = useContent();
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tokenInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    tokenInput.current?.focus();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!token.trim()) {
      setError('Paste a GitHub token to sign in.');
      return;
    }

    setBusy(true);
    try {
      await api.signIn(token);
      setToken('');
      onAuthenticated();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Something went wrong.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-auth">
      <header className="admin-auth-bar">
        <a href="/" className="underline-link">
          ← {content.site.name}
        </a>
        <ThemeToggle />
      </header>

      <main className="admin-auth-main">
        <form
          className="admin-auth-card"
          onSubmit={(event) => void handleSubmit(event)}
          noValidate
        >
          <p className="admin-eyebrow">Admin</p>
          <h1>Sign in with GitHub</h1>
          <p className="admin-auth-desc">
            The admin saves changes by committing them to{' '}
            <code>{SITE_REPO}</code> on GitHub. Paste a token with write access to
            that repository.
          </p>

          <label className="field">
            <span className="field-label">GitHub token</span>
            <span className="password-wrap">
              <input
                ref={tokenInput}
                type={showToken ? 'text' : 'password'}
                className="mono"
                value={token}
                autoComplete="off"
                spellCheck={false}
                placeholder="github_pat_…"
                onChange={(event) => setToken(event.target.value)}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowToken((previous) => !previous)}
                aria-label={showToken ? 'Hide token' : 'Show token'}
              >
                {showToken ? 'Hide' : 'Show'}
              </button>
            </span>
          </label>

          <p className="admin-auth-help">
            Create a{' '}
            <a
              className="underline-link"
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noopener noreferrer"
            >
              fine-grained token
            </a>{' '}
            with repository access to <code>{SITE_REPO}</code> and{' '}
            <strong>Contents: Read and write</strong> permission. A classic token
            with <code>repo</code> scope also works.
          </p>

          {error && <Notice>{error}</Notice>}

          <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>
            {busy ? 'Checking token…' : 'Sign in'}
          </button>

          <p className="admin-auth-foot">
            The token stays in this browser and is sent only to api.github.com.
          </p>
        </form>
      </main>
    </div>
  );
}
