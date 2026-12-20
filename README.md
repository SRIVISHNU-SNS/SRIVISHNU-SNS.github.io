# Sri Vishnu personal website

A minimal black and white personal site with a Markdown blog, a research papers page for PDFs, and a private admin area at `/admin`. The public layout follows a quiet researcher format: fixed header, centered intro with a 3:4 portrait, pinned footer, a blog grouped by year, serif article pages, and an optional oneko pixel cat that follows the cursor.

The site is fully static and deploys to GitHub Pages for free. There is no server and no database. Content and uploads live in the repository, and the admin commits changes directly to GitHub through its API.

## Stack

- **Frontend:** Vite, React 19, TypeScript, React Router v6, `react-markdown` + `remark-gfm` + `rehype-highlight` (loaded only for posts and admin preview)
- **Storage:** `public/content/content.json` (site, posts, papers) and `public/uploads/` (images and PDFs), committed to GitHub
- **Admin:** GitHub token sign in from the browser, using a token with Contents read and write access to the site repository
- **Hosting:** GitHub Pages through GitHub Actions (`.github/workflows/deploy.yml`)
- **Fonts:** Inter Variable (UI) and Lora Variable (article body), self-hosted from `@fontsource-variable`, latin subset only

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

- Public site: <http://localhost:5173>
- Admin: <http://localhost:5173/admin>
- `npm run build` runs the TypeScript check, builds `dist/`, then generates `404.html`, route entry files, `robots.txt`, and `sitemap.xml`.
- `npm run preview` serves the production build locally.

The admin in local development talks to GitHub too, so saving there commits to the live repository. To avoid that, point the dev server at a test branch or test repository using environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_GH_OWNER` | `SRIVISHNU-SNS` | GitHub account that owns the site repository |
| `VITE_GH_REPO` | `SRIVISHNU-SNS.github.io` | GitHub repository name |
| `VITE_GH_BRANCH` | `main` | Branch the admin reads and commits to |
| `SITE_URL` | `https://srivishnu.is-a.dev` | Public base URL used in the generated sitemap and robots file |

## Admin area (`/admin`)

The admin is deliberately unlinked from the public site. The page sets a `noindex, nofollow` meta tag, and `robots.txt` disallows `/admin`.

### Sign in

Open `/admin` and paste a GitHub token that can write to the site repository:

1. Create a fine-grained token at <https://github.com/settings/personal-access-tokens/new>.
2. Set repository access to only `SRIVISHNU-SNS/SRIVISHNU-SNS.github.io`.
3. Give it **Contents: Read and write** permission.
4. Paste it into the admin sign in form.

A classic token with `repo` scope also works. The token is stored in the browser's local storage for the site origin and is sent only to `api.github.com`. Use **Log out** to remove it from that browser, and revoke it in GitHub token settings to disable it everywhere. The admin only accepts tokens for `SRIVISHNU-SNS` that have push access to the repository.

Saving in the admin creates a commit on `main`. GitHub Actions rebuilds and deploys the site, which usually takes about a minute. GitHub Pages serves the new version after the workflow finishes.

What you can edit:

- **Home:** name, browser tab title, meta description, greeting, intro paragraphs (inline Markdown), interest bullets, profile photo (upload or revert to the default card, alt text), footer copyright (`{year}` is replaced automatically), and footer links.
- **Blog page:** header link label, page heading, short description, back link label, empty blog message.
- **Research page:** header link label, page heading, short description, empty page message.
- **Appearance:** default theme (black, white, or follow system; visitors can still toggle), cat on or off, remember cat position, grayscale profile photo.
- **Posts:** create, edit, and delete posts with title, slug, date, summary, published or draft state, Markdown editor with live preview, image upload inserted at the cursor, and `.md` file import. Drafts never appear publicly.
- **Research papers:** create, edit, and delete papers with title, authors, venue, date, abstract, published or draft state, and a PDF upload (up to 25 MB) or direct `https://` PDF link. Published papers need a PDF and appear on `/research`, newest first. Drafts stay private.
- **Backup & access:** download a JSON backup of all text content, posts, and papers (including drafts), and find links to the repository and token settings.

Posts are sorted newest first and grouped by year on `/blog`. The site ships with **no posts and no papers**, plus an original placeholder profile card (`public/profile-card.svg`); the default copy is generic and can be replaced entirely.

### Uploads and backups

- Uploaded images go to `public/uploads/<file>` and are served from `/uploads/<file>` (PNG, JPEG, WebP, GIF, AVIF; max 6 MB).
- Uploaded PDFs go to `public/uploads/<file>.pdf` and are served from `/uploads/<file>.pdf` (max 25 MB). The admin checks the PDF file signature before uploading. Deleting a paper or replacing its PDF removes the old file when no other paper uses it.
- Public pages read `/content/content.json` with a fresh request each load so new commits show up as soon as Pages deploys.
- The JSON backup contains the editable fields, posts, and papers only. All uploads and the full edit history are already in the Git repository.

## Deploying

The repository `SRIVISHNU-SNS/SRIVISHNU-SNS.github.io` deploys automatically on every push to `main`:

1. GitHub Actions installs dependencies and runs `npm run build`.
2. The built `dist/` folder is uploaded as a Pages artifact.
3. The `deploy` job publishes it to GitHub Pages.

In the repository settings, **Pages > Build and deployment > Source** must be set to **GitHub Actions**. The custom domain `srivishnu.is-a.dev` is added after the is-a.dev pull request is merged. The `srivishnu.json` record points a CNAME at `srivishnu-sns.github.io`.

If you fork the project to another account or repository name, update `VITE_GH_OWNER` and `VITE_GH_REPO` at build time, or change the defaults in `src/lib/api.ts`.

## Project layout

```
sri-vishnu-site/
├─ .github/workflows/  GitHub Pages deploy workflow
├─ public/
│  ├─ content/         content.json (site, posts, papers)
│  ├─ uploads/         uploaded images and PDFs (created on first upload)
│  ├─ favicon.svg
│  ├─ oneko.gif
│  ├─ profile-card.svg
│  └─ theme-init.js
├─ scripts/
│  └─ postbuild.mjs    CSP, 404 fallback, route entry files, sitemap, robots
├─ src/
│  ├─ admin/           /admin UI (GitHub sign in, dashboard, paper and post editors)
│  ├─ components/      header, footer, theme toggle, oneko, markdown, icons
│  ├─ lib/             GitHub API client, content defaults, validation, theme, formatting
│  ├─ pages/           home, blog index, post, research papers, 404
│  └─ styles.css       tokens, fonts, public styles, article typography
└─ package.json
```

## Credits

- Cat sprite and behaviour adapted from [oneko.js](https://github.com/adryd325/oneko.js) by adryd (MIT License); sprite `public/oneko.gif` from the same project. The cat is hidden automatically for visitors who prefer reduced motion.
- Layout inspired by minimal personal researcher sites; all code, copy, and default artwork here are original.
