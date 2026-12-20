import type { CSSProperties } from 'react';
import { useContent } from '../lib/content';
import { formatPostDate } from '../lib/format';
import type { Paper } from '../lib/types';
import { usePageMeta } from '../lib/usePageMeta';

function delay(index: number): CSSProperties {
  return { '--i': index } as CSSProperties;
}

function PaperCard({ paper, index }: { paper: Paper; index: number }) {
  const meta = [paper.authors, paper.venue, formatPostDate(paper.date)].filter(Boolean);

  return (
    <li className="paper-card anim" style={delay(index + 1)}>
      <div className="paper-card-head">
        <h2 className="paper-title">{paper.title}</h2>
        {paper.pdfUrl.trim() && (
          <a
            className="btn btn-small paper-pdf-link"
            href={paper.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open PDF of ${paper.title}`}
          >
            PDF
            <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
      {meta.length > 0 && <p className="paper-meta">{meta.join(' · ')}</p>}
      {paper.abstract.trim() && <p className="paper-abstract">{paper.abstract}</p>}
    </li>
  );
}

export function ResearchPage() {
  const { content } = useContent();
  const { site, papers } = content;

  usePageMeta(
    `${site.research.title} | ${site.name}`,
    site.research.description.trim() || site.metaDescription,
  );

  return (
    <div className="container page-container research-page">
      <div className="blog-head anim" style={delay(0)}>
        <h1 className="page-title">{site.research.title}</h1>
        {site.research.description.trim() && (
          <p className="page-description">{site.research.description}</p>
        )}
      </div>

      {papers.length === 0 ? (
        <p className="empty-state anim" style={delay(1)}>
          {site.research.emptyText || 'No papers published yet.'}
        </p>
      ) : (
        <ul className="paper-list">
          {papers.map((paper, index) => (
            <PaperCard key={paper.id} paper={paper} index={index} />
          ))}
        </ul>
      )}
    </div>
  );
}
