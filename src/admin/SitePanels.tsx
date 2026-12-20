import { useRef, useState, type ChangeEvent } from 'react';
import { api } from '../lib/api';
import type { DefaultTheme, SiteConfig } from '../lib/types';
import { CloseIcon, PlusIcon, UploadIcon } from '../components/Icons';
import { CheckRow, Field, Notice, Panel } from './ui';

interface SitePanelProps {
  site: SiteConfig;
  onChange: (site: SiteConfig) => void;
}

/* ---------------------------------- Home --------------------------------- */

export function HomePanel({ site, onChange }: SitePanelProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const updateHome = (patch: Partial<SiteConfig['home']>) => {
    onChange({ ...site, home: { ...site.home, ...patch } });
  };
  const updateFooter = (patch: Partial<SiteConfig['footer']>) => {
    onChange({ ...site, footer: { ...site.footer, ...patch } });
  };

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploadError(null);
    if (file.size > 6 * 1024 * 1024) {
      setUploadError('Image must be 6 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const { url } = await api.uploadImage(file);
      updateHome({ image: url });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <Panel title="Identity" description="The name and metadata used across the public site.">
        <Field label="Name">
          <input
            type="text"
            value={site.name}
            maxLength={80}
            onChange={(event) => onChange({ ...site, name: event.target.value })}
          />
        </Field>
        <Field
          label="Browser tab title"
          hint="Shown in the browser tab on the home page. Leave empty to use “Home | Name”."
        >
          <input
            type="text"
            value={site.metaTitle}
            maxLength={120}
            onChange={(event) => onChange({ ...site, metaTitle: event.target.value })}
          />
        </Field>
        <Field
          label="Meta description"
          hint="Used by search engines and link previews. Keep it short and specific."
        >
          <textarea
            rows={2}
            value={site.metaDescription}
            maxLength={300}
            onChange={(event) =>
              onChange({ ...site, metaDescription: event.target.value })
            }
          />
        </Field>
      </Panel>

      <Panel
        title="Intro"
        description="The text on the left side of the home page. Markdown works in paragraphs: **bold**, *italic*, [links](https://example.com)."
      >
        <Field label="Greeting">
          <input
            type="text"
            value={site.home.greeting}
            maxLength={120}
            onChange={(event) => updateHome({ greeting: event.target.value })}
          />
        </Field>

        <div className="field">
          <span className="field-label">Paragraphs</span>
          <div className="repeat-list">
            {site.home.paragraphs.map((paragraph, index) => (
              <div className="repeat-row repeat-row-top" key={index}>
                <textarea
                  rows={3}
                  aria-label={`Paragraph ${index + 1}`}
                  value={paragraph}
                  maxLength={1000}
                  onChange={(event) => {
                    const next = [...site.home.paragraphs];
                    next[index] = event.target.value;
                    updateHome({ paragraphs: next });
                  }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remove paragraph ${index + 1}`}
                  title="Remove paragraph"
                  disabled={site.home.paragraphs.length <= 1}
                  onClick={() =>
                    updateHome({
                      paragraphs: site.home.paragraphs.filter((_, i) => i !== index),
                    })
                  }
                >
                  <CloseIcon className="icon icon-16" />
                </button>
              </div>
            ))}
          </div>
          <div>
            <button
              type="button"
              className="btn btn-small btn-quiet"
              onClick={() => updateHome({ paragraphs: [...site.home.paragraphs, ''] })}
            >
              <PlusIcon className="icon icon-16" />
              Add paragraph
            </button>
          </div>
        </div>

        <div className="field">
          <span className="field-label">Interests</span>
          <div className="repeat-list">
            {site.home.interests.map((interest, index) => (
              <div className="repeat-row" key={index}>
                <input
                  type="text"
                  aria-label={`Interest ${index + 1}`}
                  value={interest}
                  maxLength={80}
                  placeholder="e.g. distributed systems"
                  onChange={(event) => {
                    const next = [...site.home.interests];
                    next[index] = event.target.value;
                    updateHome({ interests: next });
                  }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remove interest ${index + 1}`}
                  title="Remove interest"
                  onClick={() =>
                    updateHome({
                      interests: site.home.interests.filter((_, i) => i !== index),
                    })
                  }
                >
                  <CloseIcon className="icon icon-16" />
                </button>
              </div>
            ))}
          </div>
          <div>
            <button
              type="button"
              className="btn btn-small btn-quiet"
              onClick={() =>
                updateHome({ interests: [...site.home.interests, ''] })
              }
            >
              <PlusIcon className="icon icon-16" />
              Add interest
            </button>
          </div>
        </div>
      </Panel>

      <Panel
        title="Profile photo"
        description="Shown to the right of the intro on desktop and below it on mobile. Upload a portrait (3:4 works best)."
      >
        <div className="photo-editor">
          <div className="profile-preview">
            <img
              className={site.grayscalePhoto ? 'is-grayscale' : ''}
              src={site.home.image}
              alt=""
            />
          </div>
          <div className="photo-controls">
            <div className="button-row">
              <button
                type="button"
                className="btn btn-small"
                disabled={uploading}
                onClick={() => fileInput.current?.click()}
              >
                <UploadIcon className="icon icon-16" />
                {uploading ? 'Uploading…' : 'Upload photo'}
              </button>
              <button
                type="button"
                className="btn btn-small btn-quiet"
                disabled={site.home.image === '/profile-card.svg'}
                onClick={() => {
                  setUploadError(null);
                  updateHome({ image: '/profile-card.svg' });
                }}
              >
                Use default card
              </button>
              <input
                ref={fileInput}
                className="sr-only"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                onChange={handleUpload}
              />
            </div>
            <p className="field-hint">
              PNG, JPG, WebP, GIF, or AVIF · up to 6 MB.
            </p>
            {uploadError && <Notice>{uploadError}</Notice>}
            <Field label="Alt text" hint="Describe the image for screen readers.">
              <input
                type="text"
                value={site.home.imageAlt}
                maxLength={160}
                onChange={(event) => updateHome({ imageAlt: event.target.value })}
              />
            </Field>
          </div>
        </div>
      </Panel>

      <Panel title="Footer" description="The line at the bottom of every page and the links beside it.">
        <Field
          label="Copyright line"
          hint="Use {year} to insert the current year automatically."
        >
          <input
            type="text"
            value={site.footer.copyright}
            maxLength={160}
            onChange={(event) => updateFooter({ copyright: event.target.value })}
          />
        </Field>

        <div className="field">
          <span className="field-label">Links</span>
          <div className="repeat-list">
            {site.footer.links.map((link, index) => (
              <div className="repeat-row repeat-row-link" key={index}>
                <input
                  type="text"
                  aria-label={`Link ${index + 1} label`}
                  placeholder="label"
                  value={link.label}
                  maxLength={30}
                  onChange={(event) => {
                    const next = [...site.footer.links];
                    next[index] = { ...link, label: event.target.value };
                    updateFooter({ links: next });
                  }}
                />
                <input
                  type="text"
                  aria-label={`Link ${index + 1} URL`}
                  placeholder="https://… or mailto:you@example.com"
                  value={link.url}
                  maxLength={500}
                  onChange={(event) => {
                    const next = [...site.footer.links];
                    next[index] = { ...link, url: event.target.value };
                    updateFooter({ links: next });
                  }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remove ${link.label || `link ${index + 1}`}`}
                  title="Remove link"
                  onClick={() =>
                    updateFooter({
                      links: site.footer.links.filter((_, i) => i !== index),
                    })
                  }
                >
                  <CloseIcon className="icon icon-16" />
                </button>
              </div>
            ))}
          </div>
          <span className="field-hint">
            A link with an empty URL stays hidden on the public site, so you can
            add it later.
          </span>
          <div>
            <button
              type="button"
              className="btn btn-small btn-quiet"
              onClick={() =>
                updateFooter({
                  links: [...site.footer.links, { label: '', url: '' }],
                })
              }
            >
              <PlusIcon className="icon icon-16" />
              Add link
            </button>
          </div>
        </div>
      </Panel>
    </>
  );
}

/* ---------------------------------- Blog --------------------------------- */

export function BlogPanel({ site, onChange }: SitePanelProps) {
  const updateBlog = (patch: Partial<SiteConfig['blog']>) => {
    onChange({ ...site, blog: { ...site.blog, ...patch } });
  };
  const updateNav = (patch: Partial<SiteConfig['nav']>) => {
    onChange({ ...site, nav: { ...site.nav, ...patch } });
  };

  return (
    <Panel title="Blog page" description="Labels shown on the blog index and on each post.">
      <Field label="Header link label" hint="Shown in the top navigation.">
        <input
          type="text"
          value={site.nav.blogLabel}
          maxLength={30}
          onChange={(event) => updateNav({ blogLabel: event.target.value })}
        />
      </Field>
      <Field label="Page heading">
        <input
          type="text"
          value={site.blog.title}
          maxLength={80}
          onChange={(event) => updateBlog({ title: event.target.value })}
        />
      </Field>
      <Field
        label="Short description"
        hint="Optional. Appears under the heading on /blog."
      >
        <textarea
          rows={2}
          value={site.blog.description}
          maxLength={300}
          onChange={(event) => updateBlog({ description: event.target.value })}
        />
      </Field>
      <Field label="Back link label" hint="Shown at the top of every post.">
        <input
          type="text"
          value={site.blog.backLabel}
          maxLength={40}
          onChange={(event) => updateBlog({ backLabel: event.target.value })}
        />
      </Field>
      <Field label="Empty blog message" hint="Shown when no posts are published.">
        <input
          type="text"
          value={site.blog.emptyText}
          maxLength={120}
          onChange={(event) => updateBlog({ emptyText: event.target.value })}
        />
      </Field>
    </Panel>
  );
}

/* -------------------------------- Research ------------------------------- */

export function ResearchPanel({ site, onChange }: SitePanelProps) {
  const updateResearch = (patch: Partial<SiteConfig['research']>) => {
    onChange({ ...site, research: { ...site.research, ...patch } });
  };
  const updateNav = (patch: Partial<SiteConfig['nav']>) => {
    onChange({ ...site, nav: { ...site.nav, ...patch } });
  };

  return (
    <Panel
      title="Research page"
      description="Labels shown on the public research papers page. Add and edit papers under Research papers."
    >
      <Field label="Header link label" hint="Shown in the top navigation.">
        <input
          type="text"
          value={site.nav.researchLabel}
          maxLength={30}
          onChange={(event) => updateNav({ researchLabel: event.target.value })}
        />
      </Field>
      <Field label="Page heading">
        <input
          type="text"
          value={site.research.title}
          maxLength={80}
          onChange={(event) => updateResearch({ title: event.target.value })}
        />
      </Field>
      <Field
        label="Short description"
        hint="Optional. Appears under the heading on /research."
      >
        <textarea
          rows={2}
          value={site.research.description}
          maxLength={300}
          onChange={(event) => updateResearch({ description: event.target.value })}
        />
      </Field>
      <Field label="Empty page message" hint="Shown when no papers are published.">
        <input
          type="text"
          value={site.research.emptyText}
          maxLength={120}
          onChange={(event) => updateResearch({ emptyText: event.target.value })}
        />
      </Field>
    </Panel>
  );
}

/* ------------------------------- Appearance ------------------------------ */

const THEME_CHOICES: Array<{ value: DefaultTheme; label: string; hint: string }> = [
  { value: 'dark', label: 'Black', hint: 'Near-black background, white text.' },
  { value: 'light', label: 'White', hint: 'White background, near-black text.' },
  { value: 'system', label: 'Follow system', hint: 'Matches the visitor’s OS setting.' },
];

export function AppearancePanel({ site, onChange }: SitePanelProps) {
  return (
    <>
      <Panel
        title="Default theme"
        description="The theme visitors see on their first visit. They can still toggle it from the header at any time."
      >
        <div className="choice-list" role="radiogroup" aria-label="Default theme">
          {THEME_CHOICES.map((choice) => (
            <label className="choice-row" key={choice.value}>
              <input
                type="radio"
                name="default-theme"
                value={choice.value}
                checked={site.defaultTheme === choice.value}
                onChange={() => onChange({ ...site, defaultTheme: choice.value })}
              />
              <span className="check-copy">
                <span className="check-label">{choice.label}</span>
                <span className="check-desc">{choice.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </Panel>

      <Panel title="Cat" description="The oneko sprite lives on every public page and follows the cursor.">
        <CheckRow
          checked={site.showCat}
          onChange={(checked) => onChange({ ...site, showCat: checked })}
          label="Show the cat on the public site"
          description="It stays hidden automatically for visitors who prefer reduced motion."
        />
        <CheckRow
          checked={site.catPersistPosition}
          onChange={(checked) => onChange({ ...site, catPersistPosition: checked })}
          label="Remember where the cat was"
          description="Restores its position on the next page load."
          disabled={!site.showCat}
        />
      </Panel>

      <Panel title="Photography">
        <CheckRow
          checked={site.grayscalePhoto}
          onChange={(checked) => onChange({ ...site, grayscalePhoto: checked })}
          label="Render the profile photo in black and white"
          description="Keeps the hero image consistent with the black and white theme."
        />
      </Panel>
    </>
  );
}
