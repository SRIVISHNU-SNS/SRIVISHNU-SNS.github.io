import type { Post, Paper, SiteConfig, StoredContent } from './types';

export function createSeedSite(): SiteConfig {
  return {
    name: 'Sri Vishnu',
    metaTitle: 'Home | Sri Vishnu',
    metaDescription:
      'Sri Vishnu is a computer science undergraduate interested in distributed systems and open source AI research.',
    defaultTheme: 'dark',
    showCat: true,
    catPersistPosition: true,
    grayscalePhoto: true,
    nav: {
      blogLabel: 'Blog',
      researchLabel: 'Research papers',
    },
    home: {
      greeting: "hi, i'm sri vishnu",
      paragraphs: [
        "i'm a computer science undergrad working on **distributed systems** and **open source AI research**.",
        "lately i've been reading and building around **large language models**, **reasoning**, and **distributed training**. i follow the kind of work labs like **Nous Research** do: open models, training infrastructure, and tools anyone can run and study. a few areas i keep coming back to:",
      ],
      interests: [
        'distributed systems',
        'open source AI research',
        'large language models',
        'reasoning',
        'distributed training',
      ],
      image: '/profile-card.svg',
      imageAlt: 'Sri Vishnu',
    },
    blog: {
      title: 'Blog',
      description: '',
      backLabel: 'Back to blog',
      emptyText: 'Nothing published yet.',
    },
    research: {
      title: 'Research papers',
      description: 'Papers and preprints i have written or coauthored. PDFs open in a new tab.',
      emptyText: 'No papers published yet.',
    },
    footer: {
      copyright: '© {year} | Sri Vishnu',
      links: [
        { label: 'github', url: 'https://github.com/SRIVISHNU-SNS' },
        { label: 'linkedin', url: '' },
        { label: 'email', url: 'mailto:vishnusns@hotmail.com' },
      ],
    },
  };
}

export function createSeedContent(): StoredContent {
  return {
    version: 1,
    site: createSeedSite(),
    posts: [],
    papers: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeContent(input: unknown): StoredContent {
  const seed = createSeedContent();
  const content = isRecord(input) ? input : {};
  const site = isRecord(content.site) ? content.site : {};
  const merged = {
    ...content,
    version: 1,
    site: {
      ...seed.site,
      ...site,
      nav: { ...seed.site.nav, ...(isRecord(site.nav) ? site.nav : {}) },
      home: { ...seed.site.home, ...(isRecord(site.home) ? site.home : {}) },
      blog: { ...seed.site.blog, ...(isRecord(site.blog) ? site.blog : {}) },
      research: { ...seed.site.research, ...(isRecord(site.research) ? site.research : {}) },
      footer: { ...seed.site.footer, ...(isRecord(site.footer) ? site.footer : {}) },
    },
    posts: Array.isArray(content.posts) ? (content.posts as Post[]) : [],
    papers: Array.isArray(content.papers) ? (content.papers as Paper[]) : [],
  };
  return merged as unknown as StoredContent;
}
