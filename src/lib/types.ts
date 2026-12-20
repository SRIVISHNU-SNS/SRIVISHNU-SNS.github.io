export type DefaultTheme = 'dark' | 'light' | 'system';

export interface FooterLink {
  label: string;
  url: string;
}

export interface SiteConfig {
  name: string;
  metaTitle: string;
  metaDescription: string;
  defaultTheme: DefaultTheme;
  showCat: boolean;
  catPersistPosition: boolean;
  grayscalePhoto: boolean;
  nav: {
    blogLabel: string;
    researchLabel: string;
  };
  home: {
    greeting: string;
    paragraphs: string[];
    interests: string[];
    image: string;
    imageAlt: string;
  };
  blog: {
    title: string;
    description: string;
    backLabel: string;
    emptyText: string;
  };
  research: {
    title: string;
    description: string;
    emptyText: string;
  };
  footer: {
    copyright: string;
    links: FooterLink[];
  };
}

export interface Post {
  id: string;
  title: string;
  slug: string;
  summary: string;
  date: string;
  body: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PostInput {
  title: string;
  slug: string;
  summary: string;
  date: string;
  body: string;
  published: boolean;
}

export interface Paper {
  id: string;
  title: string;
  authors: string;
  venue: string;
  date: string;
  abstract: string;
  pdfUrl: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaperInput {
  title: string;
  authors: string;
  venue: string;
  date: string;
  abstract: string;
  pdfUrl: string;
  published: boolean;
}

export interface ContentPayload {
  site: SiteConfig;
  posts: Post[];
  papers: Paper[];
}

export interface StoredContent extends ContentPayload {
  version: number;
}

export interface AuthStatus {
  configured: boolean;
  authenticated: boolean;
}
