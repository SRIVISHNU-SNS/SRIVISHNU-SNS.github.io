import { normalizeContent } from './defaults';
import type { ContentPayload, Paper, Post } from './types';

function sortPosts(posts: Post[]): Post[] {
  return [...posts].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

function sortPapers(papers: Paper[]): Paper[] {
  return [...papers].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

export async function loadPublicContent(): Promise<ContentPayload> {
  let response: Response;
  try {
    response = await fetch(`/content/content.json?t=${Date.now()}`, { cache: 'no-store' });
  } catch {
    throw new Error('Could not load the site. Check your connection and try again.');
  }
  if (!response.ok) {
    throw new Error(`Could not load the site (${response.status}).`);
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error('The site content file is not valid JSON.');
  }
  const content = normalizeContent(data);
  return {
    site: content.site,
    posts: sortPosts(content.posts.filter((post) => post.published)),
    papers: sortPapers(content.papers.filter((paper) => paper.published)),
  };
}
