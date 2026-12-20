import type { PaperInput, PostInput, SiteConfig } from './types';

export class ValidationError extends Error {
  status = 400;

  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function object(value: unknown, name: string): Record<string, unknown> {
  if (!isObject(value)) throw new ValidationError(`${name} is invalid.`);
  return value;
}

function text(
  value: unknown,
  name: string,
  { max = 200, required = false, fallback = '' }: { max?: number; required?: boolean; fallback?: string } = {},
): string {
  if (value === undefined || value === null) {
    if (required) throw new ValidationError(`${name} is required.`);
    return fallback;
  }
  if (typeof value !== 'string') {
    throw new ValidationError(`${name} must be text.`);
  }
  const clean = value.trim();
  if (required && !clean) throw new ValidationError(`${name} is required.`);
  if (clean.length > max) {
    throw new ValidationError(`${name} must be ${max} characters or fewer.`);
  }
  return clean;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function imagePath(value: unknown, name: string): string {
  const clean = text(value, name, { max: 300, fallback: '/profile-card.svg' });
  if (!clean) return '/profile-card.svg';
  const safe =
    /^\/[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(clean) &&
    !clean.includes('..') &&
    !clean.startsWith('//');
  if (!safe) throw new ValidationError(`${name} path is invalid.`);
  return clean;
}

function listOfText(
  value: unknown,
  name: string,
  { maxItems, maxLength, required = false }: { maxItems: number; maxLength: number; required?: boolean },
): string[] {
  if (!Array.isArray(value)) throw new ValidationError(`${name} is invalid.`);
  if (value.length > maxItems) {
    throw new ValidationError(`${name} can have at most ${maxItems} items.`);
  }
  const items = value.map((item, index) => {
    if (typeof item !== 'string') {
      throw new ValidationError(`${name} item ${index + 1} must be text.`);
    }
    const clean = item.trim();
    if (clean.length > maxLength) {
      throw new ValidationError(
        `${name} item ${index + 1} must be ${maxLength} characters or fewer.`,
      );
    }
    return clean;
  });
  const filtered = items.filter(Boolean);
  if (required && filtered.length === 0) {
    throw new ValidationError(`${name} needs at least one item.`);
  }
  return filtered;
}

function linkUrl(value: string, label: string): string {
  if (!value) return '';
  if (value.startsWith('/')) {
    if (value.startsWith('//') || /\s/.test(value)) {
      throw new ValidationError(`The link "${label}" has an invalid URL.`);
    }
    return value;
  }
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new ValidationError(
      `The link "${label}" needs a full URL (https://… or mailto:…).`,
    );
  }
  if (!['http:', 'https:', 'mailto:'].includes(parsed.protocol)) {
    throw new ValidationError(
      `The link "${label}" must use https://, http://, or mailto:.`,
    );
  }
  return value;
}

function isoDate(value: unknown, name: string): string {
  const date = text(value, name, { max: 10, required: true });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new ValidationError(`${name} must use YYYY-MM-DD.`);
  }
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new ValidationError(`${name} is not a real calendar date.`);
  }
  return date;
}

function pdfUrl(value: unknown): string {
  const clean = text(value, 'PDF link', { max: 500 });
  if (!clean) return '';
  if (clean.startsWith('/uploads/')) {
    if (!/^\/uploads\/[a-f0-9-]+\.pdf$/i.test(clean)) {
      throw new ValidationError('PDF link is invalid.');
    }
    return clean;
  }
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    throw new ValidationError(
      'PDF link must be an uploaded PDF or a full https:// URL.',
    );
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new ValidationError('PDF link must use https:// or http://.');
  }
  return clean;
}

export function sanitizeSite(input: unknown): SiteConfig {
  const root = object(input, 'Site content');
  const nav = object(root.nav, 'Navigation');
  const home = object(root.home, 'Home section');
  const blog = object(root.blog, 'Blog section');
  const research =
    root.research === undefined ? {} : object(root.research, 'Research section');
  const footer = object(root.footer, 'Footer');

  const defaultTheme = ['dark', 'light', 'system'].includes(String(root.defaultTheme))
    ? (root.defaultTheme as SiteConfig['defaultTheme'])
    : 'dark';

  const rawLinks = Array.isArray(footer.links) ? footer.links : [];
  if (rawLinks.length > 12) {
    throw new ValidationError('Footer can have at most 12 links.');
  }
  const links = rawLinks
    .map((link, index) => {
      const item = object(link, `Footer link ${index + 1}`);
      const label = text(item.label, 'Link label', { max: 30 });
      const url = text(item.url, 'Link URL', { max: 500 });
      if (!label && !url) return null;
      if (!label) {
        throw new ValidationError(`Footer link ${index + 1} needs a label.`);
      }
      return { label, url: linkUrl(url, label) };
    })
    .filter((link): link is { label: string; url: string } => link !== null);

  const paragraphs = Array.isArray(home.paragraphs)
    ? home.paragraphs.map((paragraph, index) => {
        if (typeof paragraph !== 'string') {
          throw new ValidationError(`Paragraph ${index + 1} must be text.`);
        }
        const clean = paragraph.trim();
        if (!clean) {
          throw new ValidationError(`Paragraph ${index + 1} cannot be empty.`);
        }
        if (clean.length > 1000) {
          throw new ValidationError(
            `Paragraph ${index + 1} must be 1000 characters or fewer.`,
          );
        }
        return clean;
      })
    : [];

  if (paragraphs.length === 0) {
    throw new ValidationError('Add at least one intro paragraph.');
  }
  if (paragraphs.length > 8) {
    throw new ValidationError('The intro can have at most 8 paragraphs.');
  }

  return {
    name: text(root.name, 'Name', { max: 80, required: true }),
    metaTitle: text(root.metaTitle, 'Browser title', { max: 120 }),
    metaDescription: text(root.metaDescription, 'Meta description', {
      max: 300,
    }),
    defaultTheme,
    showCat: bool(root.showCat, true),
    catPersistPosition: bool(root.catPersistPosition, true),
    grayscalePhoto: bool(root.grayscalePhoto, true),
    nav: {
      blogLabel: text(nav.blogLabel, 'Blog link label', {
        max: 30,
        required: true,
      }),
      researchLabel: text(nav.researchLabel, 'Research link label', {
        max: 30,
        required: true,
      }),
    },
    home: {
      greeting: text(home.greeting, 'Greeting', { max: 120, required: true }),
      paragraphs,
      interests: listOfText(home.interests, 'Interests', {
        maxItems: 12,
        maxLength: 80,
      }),
      image: imagePath(home.image, 'Profile image'),
      imageAlt: text(home.imageAlt, 'Profile image alt text', { max: 160 }),
    },
    blog: {
      title: text(blog.title, 'Blog title', { max: 80, required: true }),
      description: text(blog.description, 'Blog description', { max: 300 }),
      backLabel: text(blog.backLabel, 'Back link label', {
        max: 40,
        required: true,
      }),
      emptyText: text(blog.emptyText, 'Empty blog message', { max: 120 }),
    },
    research: {
      title: text(research.title, 'Research page title', {
        max: 80,
        required: true,
      }),
      description: text(research.description, 'Research description', {
        max: 300,
      }),
      emptyText: text(research.emptyText, 'Empty research message', {
        max: 120,
      }),
    },
    footer: {
      copyright: text(footer.copyright, 'Copyright line', {
        max: 160,
        required: true,
      }),
      links,
    },
  };
}

export function sanitizePost(input: unknown): PostInput {
  const root = object(input, 'Post');
  const title = text(root.title, 'Title', { max: 160, required: true });
  const slug = text(root.slug, 'Slug', { max: 80, required: true }).toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new ValidationError(
      'Slug can only use lowercase letters, numbers, and single hyphens.',
    );
  }
  const summary = text(root.summary, 'Summary', { max: 400 });
  const date = isoDate(root.date, 'Date');
  const body = text(root.body, 'Post content', { max: 200000 });
  const published = bool(root.published, false);
  return { title, slug, summary, date, body, published };
}

export function sanitizePaper(input: unknown): PaperInput {
  const root = object(input, 'Paper');
  const title = text(root.title, 'Title', { max: 240, required: true });
  const authors = text(root.authors, 'Authors', { max: 300 });
  const venue = text(root.venue, 'Venue', { max: 160 });
  const date = isoDate(root.date, 'Date');
  const abstract = text(root.abstract, 'Abstract', { max: 3000 });
  const link = pdfUrl(root.pdfUrl);
  const published = bool(root.published, false);
  if (published && !link) {
    throw new ValidationError('Add a PDF before publishing this paper.');
  }
  return { title, authors, venue, date, abstract, pdfUrl: link, published };
}
