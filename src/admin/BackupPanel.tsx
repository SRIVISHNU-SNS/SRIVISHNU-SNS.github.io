import { useState } from 'react';
import { api, SITE_REPO } from '../lib/api';
import { Notice, Panel } from './ui';

export function BackupPanel() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleDownload() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.downloadBackup();
      setNotice('Backup downloaded.');
    } catch (downloadError) {
      setError(
        downloadError instanceof Error ? downloadError.message : 'Could not create the backup.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Panel
        title="Backup"
        description="Download all site text, posts, and papers as a single JSON file."
      >
        <p className="panel-text">
          The export includes every editable field, draft post, and draft paper. On
          GitHub the same data lives in <code>public/content/content.json</code>,
          and uploaded images and PDFs live in <code>public/uploads/</code>. Every
          commit is also a full history you can restore from.
        </p>
        <div>
          <button
            type="button"
            className="btn btn-small"
            disabled={busy}
            onClick={() => void handleDownload()}
          >
            {busy ? 'Preparing…' : 'Download backup (.json)'}
          </button>
        </div>
        {error && <Notice>{error}</Notice>}
        {notice && <Notice kind="success">{notice}</Notice>}
      </Panel>

      <Panel
        title="GitHub access"
        description="The admin uses a GitHub token stored in this browser."
      >
        <p className="panel-text">
          Changes are committed to <code>{SITE_REPO}</code> and published by GitHub
          Pages about a minute later. The token is stored under this browser&rsquo;s
          site data and is sent only to <code>api.github.com</code>. To sign out on a
          device, use Log out above. To revoke access completely, delete the token in
          your GitHub token settings.
        </p>
        <div className="button-row">
          <a
            className="btn btn-small"
            href="https://github.com/settings/personal-access-tokens"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub token settings ↗
          </a>
          <a
            className="btn btn-small btn-quiet"
            href={`https://github.com/${SITE_REPO}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open repository ↗
          </a>
        </div>
      </Panel>
    </>
  );
}
