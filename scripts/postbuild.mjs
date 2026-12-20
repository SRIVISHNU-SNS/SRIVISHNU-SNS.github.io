import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const contentFile = path.join(root, 'public', 'content', 'content.json');
const indexPath = path.join(dist, 'index.html');

const SITE_URL = (process.env.SITE_URL || 'https://srivishnu.is-a.dev').replace(/\/+$/, '');

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "font-src 'self'",
  "connect-src 'self' https://api.github.com",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const CSP_META = `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`;

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function sortPosts(posts) {
  return [...posts].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

if (!fs.existsSync(indexPath)) {
  throw new Error('dist/index.html is missing. Run vite build first.');
}

/* ---------------------------- SPA fallback pages --------------------------- */

let html = fs.readFileSync(indexPath, 'utf8');
if (!html.includes('Content-Security-Policy')) {
  const charset = /<meta charset="UTF-8" \/>/;
  if (charset.test(html)) {
    html = html.replace(charset, (match) => `${match}\n    ${CSP_META}`);
  } else if (html.includes('<head>')) {
    html = html.replace('<head>', `<head>\n    ${CSP_META}`);
  } else {
    throw new Error('Could not inject the Content-Security-Policy meta tag.');
  }
  fs.writeFileSync(indexPath, html, 'utf8');
}

fs.writeFileSync(path.join(dist, '404.html'), html, 'utf8');
fs.writeFileSync(path.join(dist, '.nojekyll'), '', 'utf8');

/* --------------------------- sitemap and robots ---------------------------- */

let content;
try {
  content = JSON.parse(fs.readFileSync(contentFile, 'utf8'));
} catch (error) {
  throw new Error(`Could not read public/content/content.json: ${error.message}`);
}

const posts = sortPosts(
  (Array.isArray(content.posts) ? content.posts : []).filter((post) => post.published),
);

const urls = [
  `<url><loc>${escapeXml(`${SITE_URL}/`)}</loc></url>`,
  `<url><loc>${escapeXml(`${SITE_URL}/blog`)}</loc></url>`,
  `<url><loc>${escapeXml(`${SITE_URL}/research`)}</loc></url>`,
  ...posts.map((post) => {
    const lastmod = String(post.updatedAt || post.date).slice(0, 10);
    return `<url><loc>${escapeXml(`${SITE_URL}/blog/${post.slug}`)}</loc><lastmod>${escapeXml(lastmod)}</lastmod></url>`;
  }),
];

fs.writeFileSync(
  path.join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
  'utf8',
);

fs.writeFileSync(
  path.join(dist, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
  'utf8',
);

/* ------------------ static entry files for client-side routes -------------- */

function writeRoutePage(relativeDir) {
  const dir = path.join(dist, relativeDir);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

writeRoutePage('blog');
writeRoutePage('research');
writeRoutePage('admin');
for (const post of posts) {
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)) {
    writeRoutePage(path.join('blog', post.slug));
  }
}

console.log(
  `postbuild: wrote 404.html, robots.txt, sitemap.xml, ${posts.length} post page(s), and route entry files`,
);
