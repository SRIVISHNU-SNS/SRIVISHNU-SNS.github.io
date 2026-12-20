import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { ArrowLeftIcon, PlusIcon, TrashIcon, UploadIcon } from '../components/Icons';
import { Markdown } from '../components/Markdown';
import { api } from '../lib/api';
import {
  countWords,
  formatPostDate,
  readingMinutes,
  slugify,
  todayISO,
} from '../lib/format';
import type { Post, PostInput } from '../lib/types';
import { CheckRow, Field, Notice } from './ui';

interface PostsPanelProps {
  posts: Post[];
  onPostSaved: (post: Post) => void;
  onPostDeleted: (id: string) => void;
  onEditingDirtyChange: (dirty: boolean) => void;
}

export function PostsPanel({
  posts,
  onPostSaved,
  onPostDeleted,
  onEditingDirtyChange,
}: PostsPanelProps) {
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  // Incremented only when opening an editor from the list, so saving a brand
  // new post does not remount the editor and wipe its "saved" notice.
  const [editorKey, setEditorKey] = useState(0);
  const [listError, setListError] = useState<string | null>(null);

  function openEditor(id: string | 'new') {
    setListError(null);
    setEditorKey((key) => key + 1);
    setEditingId(id);
  }

  const editingPost =
    editingId && editingId !== 'new'
      ? posts.find((post) => post.id === editingId) ?? null
      : null;

  async function handleDelete(post: Post) {
    if (
      !window.confirm(
        `Delete “${post.title}”? This cannot be undone.`,
      )
    ) {
      return;
    }
    setListError(null);
    try {
      await api.deletePost(post.id);
      onPostDeleted(post.id);
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'Could not delete the post.');
    }
  }

  if (editingId === 'new' || editingPost) {
    return (
      <PostEditor
        key={editorKey}
        post={editingPost}
        onCancel={() => setEditingId(null)}
        onSaved={(saved) => {
          onPostSaved(saved);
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
          Drafts stay private. Published posts appear on the public blog, newest first.
        </p>
        <button
          type="button"
          className="btn btn-primary btn-small"
          onClick={() => openEditor('new')}
        >
          <PlusIcon className="icon icon-16" />
          New post
        </button>
      </div>

      {listError && <Notice>{listError}</Notice>}

      {posts.length === 0 ? (
        <div className="empty-panel">
          <p className="empty-panel-title">No posts yet.</p>
          <p className="field-hint">
            Write a post, paste or import Markdown, and publish it when it&rsquo;s ready.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => openEditor('new')}
          >
            <PlusIcon className="icon icon-16" />
            Write the first post
          </button>
        </div>
      ) : (
        <ul className="admin-post-list">
          {posts.map((post) => (
            <li className="admin-post-row" key={post.id}>
              <div className="admin-post-main">
                <div className="admin-post-title">{post.title}</div>
                <div className="admin-post-meta">
                  <span
                    className={`status-badge${post.published ? ' is-live' : ''}`}
                  >
                    {post.published ? 'Published' : 'Draft'}
                  </span>
                  <span>{formatPostDate(post.date)}</span>
                  <span className="mono admin-post-slug">/blog/{post.slug}</span>
                </div>
              </div>
              <div className="admin-post-actions">
                <button
                  type="button"
                  className="btn btn-small btn-quiet"
                  onClick={() => openEditor(post.id)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Delete ${post.title}`}
                  title="Delete post"
                  onClick={() => void handleDelete(post)}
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

/* ------------------------------- Post editor ------------------------------ */

interface PostEditorProps {
  post: Post | null;
  onCancel: () => void;
  onSaved: (post: Post) => void;
  onDirtyChange: (dirty: boolean) => void;
}

function fieldsFromPost(post: Post | null): PostInput {
  return {
    title: post?.title ?? '',
    slug: post?.slug ?? '',
    summary: post?.summary ?? '',
    date: post?.date ?? todayISO(),
    body: post?.body ?? '',
    published: post?.published ?? false,
  };
}

function PostEditor({ post, onCancel, onSaved, onDirtyChange }: PostEditorProps) {
  const [title, setTitle] = useState(post?.title ?? '');
  const [slug, setSlug] = useState(post?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [summary, setSummary] = useState(post?.summary ?? '');
  const [date, setDate] = useState(post?.date ?? todayISO());
  const [body, setBody] = useState(post?.body ?? '');
  const [published, setPublished] = useState(post?.published ?? false);

  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const savedSnapshot = useRef(JSON.stringify(fieldsFromPost(post)));
  const bodyInput = useRef<HTMLTextAreaElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const markdownInput = useRef<HTMLInputElement>(null);

  const current: PostInput = useMemo(
    () => ({ title, slug, summary, date, body, published }),
    [title, slug, summary, date, body, published],
  );
  const dirty = JSON.stringify(current) !== savedSnapshot.current;
  const words = countWords(body);
  const minutes = readingMinutes(body);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  function insertAtCursor(snippet: string) {
    const textarea = bodyInput.current;
    if (!textarea) {
      setBody((previous) => previous + snippet);
      return;
    }
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const value = textarea.value;
    setBody(value.slice(0, start) + snippet + value.slice(end));
    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + snippet.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    if (file.size > 6 * 1024 * 1024) {
      setError('Image must be 6 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const { url } = await api.uploadImage(file);
      const alt = file.name.replace(/\.[^.]+$/, '').replace(/[[\]]/g, '').trim();
      setMode('write');
      insertAtCursor(`\n\n![${alt || 'image'}](${url})\n\n`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleMarkdownImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    if (body.trim() && !window.confirm('Replace the current post content with this file?')) {
      return;
    }
    try {
      const text = await file.text();
      setBody(text);
      setMode('write');
      if (!title.trim()) {
        const match = text.match(/^#\s+(.+)$/m);
        if (match) {
          const heading = match[1].trim();
          setTitle(heading);
          if (!post && !slugTouched) setSlug(slugify(heading));
        }
      }
    } catch {
      setError('Could not read that file.');
    }
  }

  function closeEditor() {
    if (dirty && !window.confirm('Discard unsaved changes to this post?')) return;
    onDirtyChange(false);
    onCancel();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const input: PostInput = {
      title: title.trim(),
      slug: slug.trim().toLowerCase(),
      summary: summary.trim(),
      date,
      body: body.trim(),
      published,
    };

    if (!input.title) {
      setError('Title is required.');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug)) {
      setError('Slug can only use lowercase letters, numbers, and single hyphens.');
      return;
    }
    if (!input.date) {
      setError('Choose a date.');
      return;
    }

    setSaving(true);
    try {
      const response = post
        ? await api.updatePost(post.id, input)
        : await api.createPost(input);
      const saved = response.post;
      savedSnapshot.current = JSON.stringify(fieldsFromPost(saved));
      setTitle(saved.title);
      setSlug(saved.slug);
      setSummary(saved.summary);
      setDate(saved.date);
      setBody(saved.body);
      setPublished(saved.published);
      setSlugTouched(true);
      setNotice('All changes saved.');
      onDirtyChange(false);
      onSaved(saved);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the post.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="post-editor">
      <div className="editor-head">
        <button type="button" className="btn btn-quiet btn-small" onClick={closeEditor}>
          <ArrowLeftIcon className="icon icon-16" />
          All posts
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
                maxLength={160}
                placeholder="A clear, specific title"
                onChange={(event) => {
                  const value = event.target.value;
                  setTitle(value);
                  if (!post && !slugTouched) setSlug(slugify(value));
                }}
              />
            </Field>

            <div className="field-grid">
              <Field
                label="Slug"
                hint={
                  <>
                    Public URL: <span className="mono">/blog/{slug || 'your-slug'}</span>
                  </>
                }
              >
                <input
                  type="text"
                  className="mono"
                  value={slug}
                  maxLength={80}
                  placeholder="my-post"
                  onChange={(event) => {
                    setSlugTouched(true);
                    setSlug(event.target.value.toLowerCase().replace(/\s+/g, '-'));
                  }}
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

            <Field
              label="Summary"
              hint={`${summary.length}/400 · Optional one-line description shown on the blog index.`}
            >
              <textarea
                rows={2}
                value={summary}
                maxLength={400}
                placeholder="What is this post about?"
                onChange={(event) => setSummary(event.target.value)}
              />
            </Field>

            <CheckRow
              checked={published}
              onChange={setPublished}
              label="Published"
              description="Visible on the public blog. Leave unchecked to keep it as a private draft."
            />
          </div>
        </section>

        <section className="panel content-panel">
          <div className="content-panel-head">
            <div className="segmented" role="group" aria-label="Editor mode">
              <button
                type="button"
                className={`seg-btn${mode === 'write' ? ' is-active' : ''}`}
                aria-pressed={mode === 'write'}
                onClick={() => setMode('write')}
              >
                Write
              </button>
              <button
                type="button"
                className={`seg-btn${mode === 'preview' ? ' is-active' : ''}`}
                aria-pressed={mode === 'preview'}
                onClick={() => setMode('preview')}
              >
                Preview
              </button>
            </div>
            <div className="content-tools">
              <button
                type="button"
                className="btn btn-small btn-quiet"
                disabled={uploading}
                onClick={() => imageInput.current?.click()}
              >
                <UploadIcon className="icon icon-16" />
                {uploading ? 'Uploading…' : 'Insert image'}
              </button>
              <button
                type="button"
                className="btn btn-small btn-quiet"
                onClick={() => markdownInput.current?.click()}
              >
                <UploadIcon className="icon icon-16" />
                Import .md
              </button>
              <input
                ref={imageInput}
                className="sr-only"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                onChange={(event) => void handleImageUpload(event)}
              />
              <input
                ref={markdownInput}
                className="sr-only"
                type="file"
                accept=".md,.markdown,.txt,text/markdown,text/plain"
                onChange={(event) => void handleMarkdownImport(event)}
              />
            </div>
          </div>

          {mode === 'write' ? (
            <textarea
              ref={bodyInput}
              className="post-textarea mono"
              aria-label="Post content in Markdown"
              value={body}
              rows={22}
              spellCheck="true"
              placeholder={
                'Write in Markdown…\n\n## A section heading\n\nA paragraph with **bold**, *italic*, and [a link](https://example.com).\n\n- a list item\n- another item\n\n```python\nprint("hello")\n```'
              }
              onChange={(event) => setBody(event.target.value)}
            />
          ) : (
            <div className="post-preview article-body">
              {body.trim() ? (
                <Markdown>{body}</Markdown>
              ) : (
                <p className="preview-empty">Nothing to preview yet.</p>
              )}
            </div>
          )}

          <div className="editor-meta">
            <span>{words} words</span>
            <span aria-hidden="true">·</span>
            <span>~{minutes} min read</span>
            <span aria-hidden="true">·</span>
            <span>Markdown supported</span>
          </div>
        </section>

        {error && <Notice>{error}</Notice>}

        <div className="editor-actions">
          <div>
            {post?.published && slug === post.slug && (
              <a
                className="btn btn-small btn-quiet"
                href={`/blog/${post.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View post ↗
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
            <button type="submit" className="btn btn-primary btn-small" disabled={saving}>
              {saving ? 'Saving…' : post ? 'Save post' : 'Create post'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
