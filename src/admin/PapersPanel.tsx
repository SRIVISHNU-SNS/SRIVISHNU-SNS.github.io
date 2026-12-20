import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { ArrowLeftIcon, PlusIcon, TrashIcon, UploadIcon } from '../components/Icons';
import { api } from '../lib/api';
import { formatPostDate, todayISO } from '../lib/format';
import type { Paper, PaperInput } from '../lib/types';
import { CheckRow, Field, Notice } from './ui';

interface PapersPanelProps {
  papers: Paper[];
  onPaperSaved: (paper: Paper) => void;
  onPaperDeleted: (id: string) => void;
  onEditingDirtyChange: (dirty: boolean) => void;
}

const UPLOADED_PDF = /^\/uploads\/[a-f0-9-]+\.pdf$/i;

function cleanupUploadedPdf(url: string, keepUrl: string) {
  if (url && url !== keepUrl && UPLOADED_PDF.test(url)) {
    void api.deletePdf(url).catch(() => {
      // A leftover file is harmless and can be removed from public/uploads later.
    });
  }
}

export function PapersPanel({
  papers,
  onPaperSaved,
  onPaperDeleted,
  onEditingDirtyChange,
}: PapersPanelProps) {
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  // Incremented only when opening an editor from the list, so saving a brand
  // new paper does not remount the editor and wipe its "saved" notice.
  const [editorKey, setEditorKey] = useState(0);
  const [listError, setListError] = useState<string | null>(null);

  function openEditor(id: string | 'new') {
    setListError(null);
    setEditorKey((key) => key + 1);
    setEditingId(id);
  }

  const editingPaper =
    editingId && editingId !== 'new'
      ? papers.find((paper) => paper.id === editingId) ?? null
      : null;

  async function handleDelete(paper: Paper) {
    if (!window.confirm(`Delete “${paper.title}”? This cannot be undone.`)) {
      return;
    }
    setListError(null);
    try {
      await api.deletePaper(paper.id);
      onPaperDeleted(paper.id);
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'Could not delete the paper.');
    }
  }

  if (editingId === 'new' || editingPaper) {
    return (
      <PaperEditor
        key={editorKey}
        paper={editingPaper}
        onCancel={() => setEditingId(null)}
        onSaved={(saved) => {
          onPaperSaved(saved);
          setEditingId(saved.id);
        }}
        onDirtyChange={onEditingDirtyChange}
      />
    );
  }

  return (
    <div className="posts-panel">
      <div className="posts-toolbar">
        <p className="field-hint">
          Drafts stay private. Published papers appear on the research papers page,
          newest first.
        </p>
        <button
          type="button"
          className="btn btn-primary btn-small"
          onClick={() => openEditor('new')}
        >
          <PlusIcon className="icon icon-16" />
          New paper
        </button>
      </div>

      {listError && <Notice>{listError}</Notice>}

      {papers.length === 0 ? (
        <div className="empty-panel">
          <p className="empty-panel-title">No papers yet.</p>
          <p className="field-hint">
            Add a title, upload the PDF, and publish it when it&rsquo;s ready.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => openEditor('new')}
          >
            <PlusIcon className="icon icon-16" />
            Add the first paper
          </button>
        </div>
      ) : (
        <ul className="admin-post-list">
          {papers.map((paper) => (
            <li className="admin-post-row" key={paper.id}>
              <div className="admin-post-main">
                <div className="admin-post-title">{paper.title}</div>
                <div className="admin-post-meta">
                  <span className={`status-badge${paper.published ? ' is-live' : ''}`}>
                    {paper.published ? 'Published' : 'Draft'}
                  </span>
                  <span>{formatPostDate(paper.date)}</span>
                  {paper.venue.trim() && <span>{paper.venue}</span>}
                  <span className="admin-post-slug">
                    {paper.pdfUrl ? 'PDF attached' : 'No PDF'}
                  </span>
                </div>
              </div>
              <div className="admin-post-actions">
                <button
                  type="button"
                  className="btn btn-small btn-quiet"
                  onClick={() => openEditor(paper.id)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Delete ${paper.title}`}
                  title="Delete paper"
                  onClick={() => void handleDelete(paper)}
                >
                  <TrashIcon className="icon icon-16" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------- Paper editor ----------------------------- */

interface PaperEditorProps {
  paper: Paper | null;
  onCancel: () => void;
  onSaved: (paper: Paper) => void;
  onDirtyChange: (dirty: boolean) => void;
}

function fieldsFromPaper(paper: Paper | null): PaperInput {
  return {
    title: paper?.title ?? '',
    authors: paper?.authors ?? '',
    venue: paper?.venue ?? '',
    date: paper?.date ?? todayISO(),
    abstract: paper?.abstract ?? '',
    pdfUrl: paper?.pdfUrl ?? '',
    published: paper?.published ?? false,
  };
}

function PaperEditor({ paper, onCancel, onSaved, onDirtyChange }: PaperEditorProps) {
  const [title, setTitle] = useState(paper?.title ?? '');
  const [authors, setAuthors] = useState(paper?.authors ?? '');
  const [venue, setVenue] = useState(paper?.venue ?? '');
  const [date, setDate] = useState(paper?.date ?? todayISO());
  const [abstract, setAbstract] = useState(paper?.abstract ?? '');
  const [pdfUrl, setPdfUrl] = useState(paper?.pdfUrl ?? '');
  const [localPdfName, setLocalPdfName] = useState('');
  const [published, setPublished] = useState(paper?.published ?? false);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const savedPdfUrl = paper?.pdfUrl ?? '';
  const savedSnapshot = useRef(JSON.stringify(fieldsFromPaper(paper)));
  const pdfInput = useRef<HTMLInputElement>(null);

  const current: PaperInput = useMemo(
    () => ({ title, authors, venue, date, abstract, pdfUrl, published }),
    [title, authors, venue, date, abstract, pdfUrl, published],
  );
  const dirty = JSON.stringify(current) !== savedSnapshot.current;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  async function handlePdfUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    setNotice(null);
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Upload a PDF file.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('PDF must be 25 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const result = await api.uploadPdf(file);
      cleanupUploadedPdf(pdfUrl, savedPdfUrl);
      setPdfUrl(result.url);
      setLocalPdfName(result.name);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  function removePdf() {
    cleanupUploadedPdf(pdfUrl, savedPdfUrl);
    setPdfUrl('');
    setLocalPdfName('');
  }

  function closeEditor() {
    if (dirty && !window.confirm('Discard unsaved changes to this paper?')) return;
    cleanupUploadedPdf(pdfUrl, savedPdfUrl);
    onDirtyChange(false);
    onCancel();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const input: PaperInput = {
      title: title.trim(),
      authors: authors.trim(),
      venue: venue.trim(),
      date,
      abstract: abstract.trim(),
      pdfUrl: pdfUrl.trim(),
      published,
    };
    const link = input.pdfUrl;

    if (!input.title) {
      setError('Title is required.');
      return;
    }
    if (!input.date) {
      setError('Choose a date.');
      return;
    }
    if (link && !UPLOADED_PDF.test(link) && !/^https?:\/\//i.test(link)) {
      setError('PDF link must be an uploaded PDF or a full https:// URL.');
      return;
    }
    if (input.published && !link) {
      setError('Add a PDF before publishing this paper.');
      return;
    }

    setSaving(true);
    try {
      const response = paper
        ? await api.updatePaper(paper.id, input)
        : await api.createPaper(input);
      const saved = response.paper;
      savedSnapshot.current = JSON.stringify(fieldsFromPaper(saved));
      setTitle(saved.title);
      setAuthors(saved.authors);
      setVenue(saved.venue);
      setDate(saved.date);
      setAbstract(saved.abstract);
      setPdfUrl(saved.pdfUrl);
      setPublished(saved.published);
      setNotice('All changes saved.');
      onDirtyChange(false);
      onSaved(saved);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the paper.');
    } finally {
      setSaving(false);
    }
  }

  const storedPdfName = UPLOADED_PDF.test(pdfUrl) ? pdfUrl.split('/').pop() ?? 'PDF' : '';
  const uploadedName = storedPdfName ? localPdfName || storedPdfName : '';

  return (
    <div className="post-editor">
      <div className="editor-head">
        <button type="button" className="btn btn-quiet btn-small" onClick={closeEditor}>
          <ArrowLeftIcon className="icon icon-16" />
          All papers
        </button>
        <span className="save-status" aria-live="polite">
          {dirty ? 'Unsaved changes' : notice ?? ''}
        </span>
      </div>

      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <section className="panel">
          <div className="panel-body">
            <Field label="Title">
              <input
                type="text"
                value={title}
                maxLength={240}
                placeholder="Paper title"
                onChange={(event) => setTitle(event.target.value)}
              />
            </Field>

            <Field label="Authors" hint="Optional. Separate names with commas.">
              <input
                type="text"
                value={authors}
                maxLength={300}
                placeholder="Sri Vishnu, ..."
                onChange={(event) => setAuthors(event.target.value)}
              />
            </Field>

            <div className="field-grid">
              <Field label="Venue" hint="Optional. Preprint, workshop, or journal.">
                <input
                  type="text"
                  value={venue}
                  maxLength={160}
                  placeholder="Preprint"
                  onChange={(event) => setVenue(event.target.value)}
                />
              </Field>
              <Field label="Date">
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                />
              </Field>
            </div>

            <div className="field">
              <span className="field-label">PDF</span>
              <div className="button-row">
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={uploading}
                  onClick={() => pdfInput.current?.click()}
                >
                  <UploadIcon className="icon icon-16" />
                  {uploading ? 'Uploading…' : pdfUrl ? 'Replace PDF' : 'Upload PDF'}
                </button>
                {pdfUrl && (
                  <>
                    <a
                      className="btn btn-small btn-quiet"
                      href={pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View PDF ↗
                    </a>
                    <button
                      type="button"
                      className="btn btn-small btn-quiet"
                      onClick={removePdf}
                    >
                      Remove
                    </button>
                  </>
                )}
                <input
                  ref={pdfInput}
                  className="sr-only"
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(event) => void handlePdfUpload(event)}
                />
              </div>
              <span className="field-hint">
                PDF only, up to 25 MB.
                {uploadedName ? ` Uploaded file: ${uploadedName}` : ''}
              </span>
              <input
                type="text"
                className="mono"
                aria-label="PDF link"
                placeholder="https://... or upload a PDF"
                value={pdfUrl}
                maxLength={500}
                onChange={(event) => {
                  setPdfUrl(event.target.value);
                  setLocalPdfName('');
                }}
              />
              <span className="field-hint">
                Keep the uploaded link, or paste a direct https:// link to a PDF hosted
                elsewhere.
              </span>
            </div>

            <Field
              label="Abstract"
              hint={`${abstract.length}/3000 · Optional. Shown on the research page.`}
            >
              <textarea
                rows={5}
                value={abstract}
                maxLength={3000}
                placeholder="A short summary of the paper."
                onChange={(event) => setAbstract(event.target.value)}
              />
            </Field>

            <CheckRow
              checked={published}
              onChange={setPublished}
              label="Published"
              description="Visible on the public research page. Leave unchecked to keep it as a private draft."
            />
          </div>
        </section>

        {error && <Notice>{error}</Notice>}

        <div className="editor-actions">
          <div>
            {paper?.published && (
              <a
                className="btn btn-small btn-quiet"
                href="/research"
                target="_blank"
                rel="noopener noreferrer"
              >
                View research page ↗
              </a>
            )}
          </div>
          <div className="button-row">
            <button
              type="button"
              className="btn btn-small btn-quiet"
              onClick={closeEditor}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-small" disabled={saving || uploading}>
              {saving ? 'Saving…' : paper ? 'Save paper' : 'Create paper'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
