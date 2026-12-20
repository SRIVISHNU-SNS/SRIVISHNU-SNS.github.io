import { normalizeContent } from './defaults';
import type {
  AuthStatus,
  ContentPayload,
  Paper,
  PaperInput,
  Post,
  PostInput,
  SiteConfig,
  StoredContent,
} from './types';
import { sanitizePaper, sanitizePost, sanitizeSite } from './validate';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const GITHUB_OWNER = import.meta.env.VITE_GH_OWNER || 'SRIVISHNU-SNS';
const GITHUB_REPO = import.meta.env.VITE_GH_REPO || 'SRIVISHNU-SNS.github.io';
const GITHUB_BRANCH = import.meta.env.VITE_GH_BRANCH || 'main';
const CONTENT_PATH = 'public/content/content.json';
const UPLOADS_PATH = 'public/uploads';
const TOKEN_KEY = 'sv-gh-token';
const API_BASE = 'https://api.github.com';

export const SITE_REPO = `${GITHUB_OWNER}/${GITHUB_REPO}`;

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const MAX_PDF_BYTES = 25 * 1024 * 1024;

const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};

/* --------------------------------- token -------------------------------- */

let memoryToken = '';

function readToken(): string {
  try {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored) return stored;
  } catch {
    // Fall back to the in-memory token when storage is unavailable.
  }
  return memoryToken;
}

function writeToken(token: string) {
  memoryToken = token;
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Private browsing may block storage. The session stays valid until the tab closes.
  }
}

function clearToken() {
  memoryToken = '';
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors on logout.
  }
}

/* ------------------------------ GitHub client ---------------------------- */

interface GitHubOptions {
  method?: string;
  body?: unknown;
}

async function github<T>(path: string, options: GitHubOptions = {}): Promise<T> {
  const token = readToken();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const init: RequestInit = {
    method: options.method ?? 'GET',
    headers,
    cache: 'no-store',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw new ApiError('Could not reach GitHub. Check your connection and try again.', 0);
  }

  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      data &&
      typeof data === 'object' &&
      'message' in data &&
      typeof data.message === 'string'
        ? data.message
        : '';

    if (response.status === 401) {
      clearToken();
      adminState = null;
      window.dispatchEvent(new Event('sv:unauthorized'));
      throw new ApiError('Your GitHub token is invalid or expired. Sign in again.', 401);
    }
    if (response.status === 403 && /rate limit/i.test(message)) {
      throw new ApiError('GitHub rate limit reached. Try again in a few minutes.', 429);
    }
    if (response.status === 403) {
      throw new ApiError(
        'GitHub denied the request. Check that the token has Contents read and write access to the site repository.',
        403,
      );
    }
    if (response.status === 404) {
      throw new ApiError('GitHub could not find the site repository or file.', 404);
    }
    if (response.status === 409) {
      throw new ApiError('The site content changed somewhere else. Reload the admin and try again.', 409);
    }
    throw new ApiError(message || `GitHub request failed (${response.status}).`, response.status);
  }

  return data as T;
}

async function verifyToken(): Promise<{ login: string }> {
  const user = await github<{ login: string }>('/user');
  if (user.login.toLowerCase() !== GITHUB_OWNER.toLowerCase()) {
    throw new ApiError(
      `This token belongs to ${user.login}, not ${GITHUB_OWNER}. Sign in with a token for ${GITHUB_OWNER}.`,
      403,
    );
  }
  let repo: { permissions?: { push?: boolean } };
  try {
    repo = await github<{ permissions?: { push?: boolean } }>(
      `/repos/${GITHUB_OWNER}/${GITHUB_REPO}`,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      throw new ApiError(
        `This token cannot access ${GITHUB_OWNER}/${GITHUB_REPO}. Choose that repository and give it Contents read and write access.`,
        403,
      );
    }
    throw error;
  }
  if (!repo.permissions?.push) {
    throw new ApiError(
      `This token cannot write to ${GITHUB_OWNER}/${GITHUB_REPO}. Give it Contents read and write access.`,
      403,
    );
  }
  return { login: user.login };
}

/* ------------------------------ base64 utils ----------------------------- */

function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  const chunk = 0x4000;
  for (let i = 0; i < bytes.length; i += chunk) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunk)));
  }
  return btoa(parts.join(''));
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodeText(value: string): string {
  return bytesToBase64(new TextEncoder().encode(value));
}

function decodeText(value: string): string {
  return new TextDecoder().decode(base64ToBytes(value));
}

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new ApiError('Could not read that file.', 400));
    reader.readAsDataURL(file);
  });
}

function createId(): string {
  return crypto.randomUUID();
}

/* ------------------------------ content store ---------------------------- */

interface AdminState {
  doc: StoredContent;
  sha: string;
}

let adminState: AdminState | null = null;

function requireAdminState(): AdminState {
  if (!adminState) {
    throw new ApiError('Admin content is not loaded. Reload the admin and try again.', 400);
  }
  return adminState;
}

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

async function fetchRepoContentFile(): Promise<{ text: string; sha: string }> {
  const file = await github<{ sha: string; content?: string; encoding?: string }>(
    `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${CONTENT_PATH}?ref=${encodeURIComponent(GITHUB_BRANCH)}`,
  );
  let text: string;
  if (file.content && file.encoding === 'base64') {
    text = decodeText(file.content);
  } else {
    const blob = await github<{ content: string }>(
      `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/blobs/${file.sha}`,
    );
    text = decodeText(blob.content);
  }
  return { text, sha: file.sha };
}

async function commitContent(doc: StoredContent, message: string): Promise<string> {
  const current = requireAdminState();
  const response = await github<{ content?: { sha?: string } }>(
    `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${CONTENT_PATH}`,
    {
      method: 'PUT',
      body: {
        message,
        content: encodeText(`${JSON.stringify(doc, null, 2)}\n`),
        sha: current.sha,
        branch: GITHUB_BRANCH,
      },
    },
  );
  return response.content?.sha || current.sha;
}

async function putRepoFile(path: string, base64Content: string, message: string): Promise<void> {
  await github(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${path}`, {
    method: 'PUT',
    body: { message, content: base64Content, branch: GITHUB_BRANCH },
  });
}

async function deleteRepoFile(path: string, message: string): Promise<void> {
  let file: { sha: string };
  try {
    file = await github<{ sha: string }>(
      `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${path}?ref=${encodeURIComponent(GITHUB_BRANCH)}`,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      throw new ApiError('File not found.', 404);
    }
    throw error;
  }
  await github(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${path}`, {
    method: 'DELETE',
    body: { message, sha: file.sha, branch: GITHUB_BRANCH },
  });
}

function uploadedPdfName(url: string): string | null {
  if (typeof url !== 'string') return null;
  const match = /^\/uploads\/([a-f0-9-]+\.pdf)$/i.exec(url);
  return match ? match[1] : null;
}

async function removePdfIfUnused(url: string): Promise<void> {
  const filename = uploadedPdfName(url);
  if (!filename || !adminState) return;
  if (adminState.doc.papers.some((paper) => paper.pdfUrl === url)) return;
  try {
    await deleteRepoFile(`${UPLOADS_PATH}/${filename}`, `Delete unused PDF ${filename}`);
  } catch {
    // A leftover file is harmless and can be removed from the repository later.
  }
}

/* ---------------------------------- api ---------------------------------- */

export const api = {
  authStatus: async (): Promise<AuthStatus> => {
    if (!readToken()) return { configured: true, authenticated: false };
    try {
      await verifyToken();
      return { configured: true, authenticated: true };
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        clearToken();
        adminState = null;
        return { configured: true, authenticated: false };
      }
      throw error;
    }
  },

  signIn: async (token: string): Promise<{ login: string }> => {
    const clean = token.trim();
    if (!clean) throw new ApiError('Paste a GitHub token to sign in.', 400);
    writeToken(clean);
    try {
      return await verifyToken();
    } catch (error) {
      clearToken();
      throw error;
    }
  },

  logout: async (): Promise<{ ok: true }> => {
    clearToken();
    adminState = null;
    return { ok: true };
  },

  adminContent: async (): Promise<ContentPayload> => {
    const file = await fetchRepoContentFile();
    let parsed: unknown;
    try {
      parsed = JSON.parse(file.text);
    } catch {
      throw new ApiError('The content file in GitHub is not valid JSON.', 500);
    }
    const doc = normalizeContent(parsed);
    adminState = { doc, sha: file.sha };
    return {
      site: doc.site,
      posts: sortPosts(doc.posts),
      papers: sortPapers(doc.papers),
    };
  },

  saveSite: async (site: SiteConfig): Promise<{ site: SiteConfig }> => {
    const clean = sanitizeSite(site);
    const current = requireAdminState();
    const doc: StoredContent = { ...current.doc, site: clean };
    const sha = await commitContent(doc, 'Update site settings');
    adminState = { doc, sha };
    return { site: clean };
  },

  createPost: async (post: PostInput): Promise<{ post: Post }> => {
    const data = sanitizePost(post);
    const current = requireAdminState();
    if (current.doc.posts.some((item) => item.slug.toLowerCase() === data.slug)) {
      throw new ApiError('A post with this slug already exists. Choose another slug.', 409);
    }
    const now = new Date().toISOString();
    const created: Post = { id: createId(), ...data, createdAt: now, updatedAt: now };
    const doc: StoredContent = { ...current.doc, posts: [...current.doc.posts, created] };
    const sha = await commitContent(doc, `Add post: ${created.title}`);
    adminState = { doc, sha };
    return { post: created };
  },

  updatePost: async (id: string, post: PostInput): Promise<{ post: Post }> => {
    const data = sanitizePost(post);
    const current = requireAdminState();
    const existing = current.doc.posts.find((item) => item.id === id);
    if (!existing) throw new ApiError('Post not found.', 404);
    if (
      current.doc.posts.some(
        (item) => item.id !== existing.id && item.slug.toLowerCase() === data.slug,
      )
    ) {
      throw new ApiError('A post with this slug already exists. Choose another slug.', 409);
    }
    const updated: Post = { ...existing, ...data, updatedAt: new Date().toISOString() };
    const doc: StoredContent = {
      ...current.doc,
      posts: current.doc.posts.map((item) => (item.id === id ? updated : item)),
    };
    const sha = await commitContent(doc, `Update post: ${updated.title}`);
    adminState = { doc, sha };
    return { post: updated };
  },

  deletePost: async (id: string): Promise<{ ok: true }> => {
    const current = requireAdminState();
    const existing = current.doc.posts.find((item) => item.id === id);
    if (!existing) throw new ApiError('Post not found.', 404);
    const doc: StoredContent = {
      ...current.doc,
      posts: current.doc.posts.filter((item) => item.id !== id),
    };
    const sha = await commitContent(doc, `Delete post: ${existing.title}`);
    adminState = { doc, sha };
    return { ok: true };
  },

  uploadImage: async (file: File): Promise<{ url: string }> => {
    const extension = IMAGE_EXTENSIONS[file.type];
    if (!extension) {
      throw new ApiError('Unsupported image type. Use PNG, JPG, WebP, GIF, or AVIF.', 400);
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new ApiError('Image must be 6 MB or smaller.', 413);
    }
    const filename = `${createId()}${extension}`;
    const base64 = await fileToBase64(file);
    await putRepoFile(`${UPLOADS_PATH}/${filename}`, base64, `Upload image ${filename}`);
    return { url: `/uploads/${filename}` };
  },

  createPaper: async (paper: PaperInput): Promise<{ paper: Paper }> => {
    const data = sanitizePaper(paper);
    const current = requireAdminState();
    const now = new Date().toISOString();
    const created: Paper = { id: createId(), ...data, createdAt: now, updatedAt: now };
    const doc: StoredContent = { ...current.doc, papers: [...current.doc.papers, created] };
    const sha = await commitContent(doc, `Add paper: ${created.title}`);
    adminState = { doc, sha };
    return { paper: created };
  },

  updatePaper: async (id: string, paper: PaperInput): Promise<{ paper: Paper }> => {
    const data = sanitizePaper(paper);
    const current = requireAdminState();
    const existing = current.doc.papers.find((item) => item.id === id);
    if (!existing) throw new ApiError('Paper not found.', 404);
    const previousPdf = existing.pdfUrl;
    const updated: Paper = { ...existing, ...data, updatedAt: new Date().toISOString() };
    const doc: StoredContent = {
      ...current.doc,
      papers: current.doc.papers.map((item) => (item.id === id ? updated : item)),
    };
    const sha = await commitContent(doc, `Update paper: ${updated.title}`);
    adminState = { doc, sha };
    if (previousPdf && previousPdf !== updated.pdfUrl) {
      await removePdfIfUnused(previousPdf);
    }
    return { paper: updated };
  },

  deletePaper: async (id: string): Promise<{ ok: true }> => {
    const current = requireAdminState();
    const existing = current.doc.papers.find((item) => item.id === id);
    if (!existing) throw new ApiError('Paper not found.', 404);
    const doc: StoredContent = {
      ...current.doc,
      papers: current.doc.papers.filter((item) => item.id !== id),
    };
    const sha = await commitContent(doc, `Delete paper: ${existing.title}`);
    adminState = { doc, sha };
    await removePdfIfUnused(existing.pdfUrl);
    return { ok: true };
  },

  uploadPdf: async (file: File): Promise<{ url: string; name: string; size: number }> => {
    const looksLikePdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!looksLikePdf) throw new ApiError('Unsupported file type. Upload a PDF.', 400);
    if (file.size > MAX_PDF_BYTES) throw new ApiError('PDF must be 25 MB or smaller.', 413);
    const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    if (String.fromCharCode(...head) !== '%PDF-') {
      throw new ApiError('That file is not a valid PDF.', 400);
    }
    const filename = `${createId()}.pdf`;
    const base64 = await fileToBase64(file);
    await putRepoFile(`${UPLOADS_PATH}/${filename}`, base64, `Upload PDF ${filename}`);
    return { url: `/uploads/${filename}`, name: file.name, size: file.size };
  },

  deletePdf: async (url: string): Promise<{ ok: true }> => {
    const filename = uploadedPdfName(url);
    if (!filename) throw new ApiError('Invalid file name.', 400);
    const current = requireAdminState();
    if (current.doc.papers.some((paper) => paper.pdfUrl === url)) {
      throw new ApiError('This PDF is used by a paper.', 409);
    }
    await deleteRepoFile(`${UPLOADS_PATH}/${filename}`, `Delete unused PDF ${filename}`);
    return { ok: true };
  },

  downloadBackup: async (): Promise<void> => {
    const file = await fetchRepoContentFile();
    let parsed: unknown;
    try {
      parsed = JSON.parse(file.text);
    } catch {
      throw new ApiError('The content file in GitHub is not valid JSON.', 500);
    }
    const doc = normalizeContent(parsed);
    const blob = new Blob([`${JSON.stringify(doc, null, 2)}\n`], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const date = new Date().toISOString().slice(0, 10);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `sri-vishnu-site-backup-${date}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
